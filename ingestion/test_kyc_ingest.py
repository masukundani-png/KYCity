"""Stdlib unittest suite: python3 -m unittest discover -s ingestion"""

import unittest
import urllib.request
from pathlib import Path

import kyc_ingest as k


class UrlSafety(unittest.TestCase):
    def test_requires_https(self):
        for bad in ["http://example.org/a.pdf", "ftp://x/y", "file:///etc/passwd", "//x/y", "javascript:alert(1)", ""]:
            with self.assertRaises(ValueError, msg=bad):
                k.validate_https_url(bad)

    def test_rejects_embedded_credentials(self):
        with self.assertRaises(ValueError):
            k.validate_https_url("https://user:pw@example.org/a.pdf")

    def test_accepts_plain_https(self):
        self.assertEqual(k.validate_https_url("  https://example.org/a.pdf "), "https://example.org/a.pdf")

    def test_rejects_non_public_hosts(self):
        for bad in ["https://127.0.0.1/a.pdf", "https://localhost/a.pdf", "https://169.254.169.254/latest",
                    "https://10.0.0.5/x", "https://192.168.1.1/x", "https://[::1]/x"]:
            with self.assertRaises(ValueError, msg=bad):
                k.reject_non_public_host(bad)

    def test_redirects_must_stay_https_and_public(self):
        h = k._HttpsOnlyRedirects()
        req = urllib.request.Request("https://example.org/a")
        for target in ["http://example.org/b", "https://127.0.0.1/b", "https://169.254.169.254/"]:
            with self.assertRaises(ValueError, msg=target):
                h.redirect_request(req, None, 302, "Found", {}, target)


class PdfCheck(unittest.TestCase):
    def test_magic_number(self):
        k.check_pdf_bytes(b"%PDF-1.7 ...")
        for bad in [b"<html>", b"", b"MZ\x90\x00", b" %PDF-1.7"]:
            with self.assertRaises(ValueError):
                k.check_pdf_bytes(bad)


class Segmentation(unittest.TestCase):
    PAGES = [
        (1, "Preamble line about nothing legal. TEST TEXT.\n1. Definitions\nTEST definition text."),
        (2, "continued TEST text\n2. Scope\nTEST scope text\n2.1. Detail\nTEST detail"),
        (3, ""),
    ]

    def test_clauses_carry_numbers_and_pages(self):
        clauses, report = k.segment_clauses(self.PAGES)
        nums = [c.clause_number for c in clauses]
        self.assertEqual(nums, [None, "1", "2", "2.1"])
        by = {c.clause_number: c for c in clauses}
        self.assertEqual((by["1"].page_start, by["1"].page_end), (1, 2))
        self.assertEqual(by["2.1"].page_start, 2)
        self.assertEqual([c.sort_order for c in clauses], [1, 2, 3, 4])
        self.assertEqual(report.empty_pages, 1)
        self.assertTrue(any("no extractable text" in w for w in report.warnings))

    def test_text_is_never_altered(self):
        clauses, _ = k.segment_clauses([(1, "1. Heading\nline one\nline two")])
        self.assertEqual(clauses[0].body_original, "line one\nline two")

    def test_short_text_warns(self):
        _, report = k.segment_clauses([(1, "tiny")])
        self.assertTrue(any("very short" in w for w in report.warnings))


class Manifest(unittest.TestCase):
    def test_never_auto_verified(self):
        m = k.build_manifest(
            municipality_slug="city-of-johannesburg", source_url="https://example.org/a.pdf",
            publisher_name="TEST", title="TEST", source_file_sha256="0" * 64, pages=[(1, "1. A\nTEST")],
        )
        self.assertEqual(m.workflow_status, "ingested")
        self.assertEqual(m.legal_status, "unknown")
        self.assertEqual(len(m.extracted_text_sha256), 64)

    def test_manifest_refuses_http(self):
        with self.assertRaises(ValueError):
            k.build_manifest(municipality_slug="x", source_url="http://example.org/a.pdf", publisher_name="t",
                             title="t", source_file_sha256="0" * 64, pages=[])

    def test_export_roundtrip(self, tmp=Path("/tmp/kyc_ingest_test.json")):
        m = k.build_manifest(municipality_slug="x", source_url="https://example.org/a.pdf", publisher_name="t",
                             title="t", source_file_sha256="0" * 64, pages=[(1, "1. A\nTEST")])
        k.export_manifest_json(m, tmp)
        self.assertIn('"workflow_status": "ingested"', tmp.read_text(encoding="utf-8"))
        tmp.unlink()


if __name__ == "__main__":
    unittest.main()
