"""Controlled PDF ingestion & clause segmentation package for Know Your City (Milestone D).

Validates source URLs, enforces timeouts and size limits, computes SHA-256 checksums, extracts
page-marked text, segments clauses with page references, and emits a JSON review manifest for
manual verification before database publication. Never auto-marks documents as legally verified.
"""

from __future__ import annotations

import hashlib
import json
import ipaddress
import re
import socket
import urllib.parse
import urllib.request
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

MAX_PDF_BYTES = 50 * 1024 * 1024  # 50 MiB, matching storage bucket limit
FETCH_TIMEOUT_SECONDS = 30


@dataclass(frozen=True)
class ClauseDraft:
    clause_number: str | None
    heading: str | None
    body_original: str
    page_start: int
    page_end: int
    sort_order: int


@dataclass(frozen=True)
class QualityReport:
    total_pages: int
    empty_pages: int
    total_characters: int
    warnings: list[str]


@dataclass(frozen=True)
class IngestionManifest:
    municipality_slug: str
    source_url: str
    publisher_name: str
    title: str
    source_file_sha256: str
    extracted_text_sha256: str
    extraction_method: str
    accessed_at: str
    quality_report: QualityReport
    clauses: list[ClauseDraft]
    workflow_status: str = "ingested"
    legal_status: str = "unknown"


def validate_https_url(url: str) -> str:
    stripped = url.strip()
    parsed = urllib.parse.urlsplit(stripped)
    if parsed.scheme != "https" or not parsed.hostname:
        raise ValueError("Source URL must use https://")
    if parsed.username or parsed.password:
        raise ValueError("Source URL must not contain credentials")
    return stripped


def reject_non_public_host(url: str) -> None:
    """Refuse hosts that resolve to private, loopback, link-local or otherwise non-public addresses.

    Guards against server-side request forgery (e.g. cloud metadata at 169.254.169.254). Resolution
    happens again at connect time, so this is a best-effort check, not a complete defence: run the
    pipeline from a network that cannot reach internal services.
    """
    host = urllib.parse.urlsplit(url).hostname
    if not host:
        raise ValueError("Source URL has no host")
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror as exc:
        raise ValueError(f"Cannot resolve host {host!r}") from exc
    for info in infos:
        addr = ipaddress.ip_address(info[4][0])
        if not addr.is_global:
            raise ValueError(f"Host {host!r} resolves to a non-public address")


def check_pdf_bytes(data: bytes) -> None:
    """A PDF must start with the %PDF- magic number whatever its URL or Content-Type claims."""
    if not data.startswith(b"%PDF-"):
        raise ValueError("Downloaded file is not a PDF (missing %PDF- header)")


class _HttpsOnlyRedirects(urllib.request.HTTPRedirectHandler):
    """Follow redirects only to public https URLs (no downgrade to http, no internal targets)."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[no-untyped-def]
        absolute = urllib.parse.urljoin(req.full_url, newurl)
        validate_https_url(absolute)
        reject_non_public_host(absolute)
        return super().redirect_request(req, fp, code, msg, headers, absolute)


def download_pdf(url: str, dest_path: Path) -> str:
    safe_url = validate_https_url(url)
    reject_non_public_host(safe_url)
    opener = urllib.request.build_opener(_HttpsOnlyRedirects)
    req = urllib.request.Request(
        safe_url,
        headers={"User-Agent": "KnowYourCity-Ingestion/0.1 (+civic-education)"},
    )
    with opener.open(req, timeout=FETCH_TIMEOUT_SECONDS) as resp:
        data = resp.read(MAX_PDF_BYTES + 1)
        if len(data) > MAX_PDF_BYTES:
            raise ValueError("Downloaded file exceeds 50 MiB limit")
    check_pdf_bytes(data)

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    dest_path.write_bytes(data)
    return hashlib.sha256(data).hexdigest()


_SECTION_RE = re.compile(r"^(\d+(?:\.\d+)*)\.\s+([A-Z][^\n]{2,100})$")


def segment_clauses(pages: Iterable[tuple[int, str]]) -> tuple[list[ClauseDraft], QualityReport]:
    clauses: list[ClauseDraft] = []
    empty_pages = 0
    total_pages = 0
    total_chars = 0
    warnings: list[str] = []

    current_num: str | None = None
    current_heading: str | None = None
    current_lines: list[str] = []
    start_page = 1
    last_page = 1
    order = 1

    def flush() -> None:
        nonlocal order
        body = "\n".join(current_lines).strip()
        if body:
            clauses.append(
                ClauseDraft(
                    clause_number=current_num,
                    heading=current_heading,
                    body_original=body,
                    page_start=start_page,
                    page_end=last_page,
                    sort_order=order,
                )
            )
            order += 1

    for page_num, raw_text in pages:
        total_pages += 1
        cleaned = raw_text.strip()
        total_chars += len(cleaned)
        if not cleaned:
            empty_pages += 1
            continue
        for line in cleaned.splitlines():
            line_s = line.strip()
            if not line_s:
                continue
            m = _SECTION_RE.match(line_s)
            if m:
                flush()
                current_num = m.group(1)
                current_heading = m.group(2)
                current_lines = []
                start_page = page_num
                last_page = page_num
            else:
                if not current_lines and current_num is None:
                    start_page = page_num
                current_lines.append(line_s)
                last_page = page_num

    flush()
    if empty_pages > 0:
        warnings.append(f"{empty_pages} page(s) contained no extractable text (OCR may be needed).")
    if total_chars < 200:
        warnings.append("Extracted text is very short; verify PDF is not scanned images.")

    report = QualityReport(
        total_pages=total_pages,
        empty_pages=empty_pages,
        total_characters=total_chars,
        warnings=warnings,
    )
    return clauses, report


def build_manifest(
    *,
    municipality_slug: str,
    source_url: str,
    publisher_name: str,
    title: str,
    source_file_sha256: str,
    pages: list[tuple[int, str]],
    extraction_method: str = "pypdf-text",
) -> IngestionManifest:
    joined_text = "\n\n".join(f"--- PAGE {p} ---\n{txt}" for p, txt in pages)
    extracted_sha = hashlib.sha256(joined_text.encode("utf-8")).hexdigest()
    clauses, report = segment_clauses(pages)
    return IngestionManifest(
        municipality_slug=municipality_slug,
        source_url=validate_https_url(source_url),
        publisher_name=publisher_name,
        title=title,
        source_file_sha256=source_file_sha256,
        extracted_text_sha256=extracted_sha,
        extraction_method=extraction_method,
        accessed_at=datetime.now(timezone.utc).isoformat(),
        quality_report=report,
        clauses=clauses,
    )


def export_manifest_json(manifest: IngestionManifest, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(asdict(manifest), indent=2, ensure_ascii=False), encoding="utf-8")
