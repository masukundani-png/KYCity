import { useCallback, useEffect, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { AppLink } from '../../components/AppLink';
import { ExternalLink } from '../../components/ExternalLink';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { LegalStatusBadge } from '../../components/ui/LegalStatusBadge';
import { SourcePanel } from '../../components/ui/SourcePanel';
import { primaryButtonClass } from '../../components/ui/buttons';
import { useRepositories } from '../../data/RepositoriesProvider';
import { T, useI18n } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { useLoad } from '../../lib/useLoad';
import { usePageTitle } from '../../lib/usePageTitle';
import { shortMunicipalityName, type Municipality } from '../municipalities/types';
import { isCurrentLawVersion, todayIso, versionNotice } from './currentLaw';
import type { ClauseRecord, InstrumentDetail, VersionDetail, VersionSummary } from './types';

const MAX_DEPTH = 4;
const CLAUSE_CAP = 5000;

const date = (s: string | null) => (s ? s.slice(0, 10) : null);

function Row({ label, value }: { label: MessageKey; value: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <dt className="font-medium text-slate-900">
        <T k={label} />
      </dt>
      <dd className="break-words">{value ?? <T k="doc.provenance.notRecorded" />}</dd>
    </div>
  );
}

function Provenance({
  version,
  detail,
}: {
  version: VersionSummary;
  detail: VersionDetail | null;
}) {
  return (
    <SourcePanel>
      <dl className="space-y-2">
        <Row label="doc.provenance.gazette" value={version.gazetteName} />
        <Row label="doc.provenance.gazetteNumber" value={version.gazetteNumber} />
        <Row label="doc.provenance.notice" value={version.noticeNumber} />
        <Row label="doc.provenance.pages" value={version.pageRange} />
        <Row label="doc.provenance.published" value={date(version.publicationDate)} />
        <Row label="doc.provenance.commenced" value={date(version.commencementDate)} />
        <Row label="doc.provenance.effectiveFrom" value={date(version.effectiveFrom)} />
        <Row label="doc.provenance.effectiveTo" value={date(version.effectiveTo)} />
        <Row label="doc.provenance.verified" value={date(version.verifiedAt)} />
        <Row label="doc.provenance.approved" value={date(version.approvedAt)} />
        <Row
          label="doc.provenance.sha"
          value={
            version.sourceFileSha256 ? (
              <code className="text-xs break-all">{version.sourceFileSha256}</code>
            ) : null
          }
        />
        <Row label="doc.provenance.extraction" value={version.extractionMethod} />
      </dl>
      <h3 className="mt-4 font-semibold text-slate-900">
        <T k="doc.provenance.sources" />
      </h3>
      {detail === null ? null : detail.sources.length === 0 ? (
        <p className="mt-1">
          <T k="doc.provenance.noSources" />
        </p>
      ) : (
        <ul className="mt-2 space-y-3">
          {detail.sources.map((s) => (
            <li key={s.id} className="rounded-lg bg-slate-50 p-3">
              <p className="font-medium text-slate-900">
                <ExternalLink href={s.url}>{s.title}</ExternalLink>
              </p>
              <p>
                <Badge
                  tone={s.isPrimaryAuthority ? 'success' : 'neutral'}
                  glyph={s.isPrimaryAuthority ? '✓' : '•'}
                >
                  <T
                    k={s.isPrimaryAuthority ? 'doc.provenance.primary' : 'doc.provenance.secondary'}
                  />
                </Badge>
              </p>
              <p>
                <T k="doc.provenance.publisher" />: {s.publisherName}
              </p>
              {s.reference ? (
                <p>
                  <T k="doc.provenance.reference" />: {s.reference}
                </p>
              ) : null}
              {s.accessedAt ? (
                <p>
                  <T k="doc.provenance.accessed" />: {date(s.accessedAt)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </SourcePanel>
  );
}

function depthOf(c: ClauseRecord, byId: Map<string, ClauseRecord>): number {
  let d = 0;
  let cur: ClauseRecord | undefined = c;
  while (cur?.parentId && d < MAX_DEPTH) {
    cur = byId.get(cur.parentId);
    d += 1;
  }
  return d;
}

function pagesLabel(c: ClauseRecord) {
  if (c.pageStart === null) return null;
  return c.pageEnd !== null && c.pageEnd !== c.pageStart ? (
    <T k="doc.clauses.pages" params={{ from: String(c.pageStart), to: String(c.pageEnd) }} />
  ) : (
    <T k="doc.clauses.page" params={{ page: String(c.pageStart) }} />
  );
}

function Clauses({ clauses }: { clauses: ClauseRecord[] }) {
  const { t } = useI18n();
  const byId = new Map(clauses.map((c) => [c.id, c]));
  return (
    <div className="space-y-6">
      <nav aria-labelledby="toc-title" className="rounded-lg border border-slate-300 bg-white p-4">
        <h3 id="toc-title" className="font-semibold text-slate-900">
          <T k="doc.clauses.toc" />
        </h3>
        <ol className="mt-2 max-h-80 space-y-1 overflow-auto text-sm">
          {clauses.map((c) => (
            <li key={c.id} style={{ marginLeft: `${depthOf(c, byId) * 1}rem` }}>
              <a href={`#clause-${c.id}`} className="text-green-700 underline underline-offset-4">
                {[c.number, c.heading].filter(Boolean).join(' ') || c.id.slice(0, 8)}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="space-y-5">
        {clauses.map((c) => (
          <article
            key={c.id}
            id={`clause-${c.id}`}
            tabIndex={-1}
            style={{ marginLeft: `${depthOf(c, byId) * 1}rem` }}
            className="scroll-mt-24 border-l-4 border-slate-200 pl-4 target:border-green-700"
          >
            <h3 className="font-semibold text-slate-900">
              {[c.number, c.heading].filter(Boolean).join(' ')}
            </h3>
            {/* Plain text only: legal text is never interpreted as HTML or Markdown. */}
            <p className="mt-1 max-w-prose whitespace-pre-wrap text-slate-900">{c.body}</p>
            <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-700">
              {pagesLabel(c) ? <span>{pagesLabel(c)}</span> : null}
              {c.locator ? <span>{c.locator}</span> : null}
              <a
                href={`#clause-${c.id}`}
                className="underline underline-offset-4"
                aria-label={`${t('doc.clauses.permalink')}: ${c.number ?? ''}`}
              >
                <T k="doc.clauses.permalink" />
              </a>
            </p>
          </article>
        ))}
      </div>
      {clauses.length >= CLAUSE_CAP ? (
        <p className="font-medium text-amber-900">
          <T k="doc.clauses.truncated" />
        </p>
      ) : null}
    </div>
  );
}

function selectVersion(detail: InstrumentDetail | null, requested: string | null, today: string) {
  const versions = detail ? detail.versions : [];
  const currentVersion = detail
    ? versions.find((v) => isCurrentLawVersion(detail.instrument, v, today))
    : undefined;
  const requestedFound = requested ? versions.find((v) => v.id === requested) : undefined;
  const version: VersionSummary | undefined = requestedFound ?? currentVersion ?? versions[0];
  return { versions, currentVersion, requestedFound, version };
}

function VersionContent({
  versionId,
  version,
  children,
}: {
  versionId: string;
  version: VersionSummary;
  children: ReactNode;
}) {
  const { library } = useRepositories();
  const loadVersion = useCallback(() => library.getVersionDetail(versionId), [library, versionId]);
  const vload = useLoad(`v|${versionId}`, loadVersion);
  const vdetail = vload.status === 'ready' ? vload.data : null;

  // Scroll to a clause named in the address once the text has rendered.
  const hash = typeof window === 'undefined' ? '' : window.location.hash;
  useEffect(() => {
    if (!vdetail || !hash.startsWith('#clause-')) return;
    const el = document.getElementById(hash.slice(1));
    if (el) {
      el.scrollIntoView?.();
      el.focus({ preventScroll: true });
    }
  }, [vdetail, hash]);

  return (
    <>
      <Provenance version={version} detail={vdetail} />
      {children}
      <section aria-labelledby="clauses-title">
        <h2 id="clauses-title" className="mb-3 text-xl font-bold text-slate-900">
          <T k="doc.clauses.title" />
        </h2>
        {vload.status === 'loading' ? (
          <p role="status">
            <T k="doc.loading" />
          </p>
        ) : vload.status === 'error' ? (
          <p role="alert" className="font-medium text-red-900">
            <T k="doc.clauses.loadError" />
          </p>
        ) : vdetail && vdetail.clauses.length > 0 ? (
          <Clauses clauses={vdetail.clauses} />
        ) : (
          <p>
            <T k="doc.clauses.none" />
          </p>
        )}
      </section>
    </>
  );
}

export function DocumentPage({ municipality, slug }: { municipality: Municipality; slug: string }) {
  const { library } = useRepositories();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const name = shortMunicipalityName(municipality.name);

  const loadInstrument = useCallback(
    () => library.getInstrument(municipality.id, slug),
    [library, municipality.id, slug],
  );
  const inst = useLoad(`${municipality.id}|${slug}`, loadInstrument);
  const detail: InstrumentDetail | null = inst.status === 'ready' ? inst.data : null;

  const today = todayIso();
  const selection = selectVersion(detail, params.get('v'), today);
  const { version, versions, requestedFound, currentVersion } = selection;
  const requested = params.get('v');

  usePageTitle(detail?.instrument.title ?? t('doc.loading'));

  if (inst.status === 'loading')
    return (
      <p role="status">
        <T k="doc.loading" />
      </p>
    );
  if (inst.status === 'error')
    return (
      <p role="alert" className="font-medium text-red-900">
        <T k="doc.error" />
      </p>
    );
  if (!detail)
    return (
      <Card as="section" className="max-w-prose">
        <h1 className="text-2xl font-bold text-slate-900">
          <T k="doc.notFound.title" />
        </h1>
        <p className="mt-2 text-slate-800">
          <T k="doc.notFound.body" params={{ municipality: name }} />
        </p>
        <p className="mt-4">
          <AppLink to="/bylaws" className={primaryButtonClass}>
            <T k="doc.back" />
          </AppLink>
        </p>
      </Card>
    );

  const { instrument } = detail;
  const notice = version ? versionNotice(instrument, version, today) : null;
  const isCurrent = version ? isCurrentLawVersion(instrument, version, today) : false;

  return (
    <article className="space-y-6">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{instrument.title}</h1>
        {instrument.shortDescription ? (
          <p className="max-w-prose text-lg text-slate-700">{instrument.shortDescription}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          {version ? <LegalStatusBadge status={version.legalStatus} /> : null}
          {isCurrent ? (
            <Badge tone="success" glyph="✓">
              <T k="doc.current.badge" />
            </Badge>
          ) : null}
        </div>
      </header>

      {notice ? (
        <div
          role="note"
          className="rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-amber-950"
        >
          <p className="font-semibold">
            <T k={`doc.notice.${notice}` as MessageKey} />
          </p>
          {currentVersion && currentVersion.id !== version?.id ? (
            <p className="mt-2">
              <AppLink
                to={`/bylaws/${encodeURIComponent(instrument.slug)}`}
                extra={{ v: currentVersion.id }}
                className="font-medium underline underline-offset-4"
              >
                <T k="doc.notice.viewCurrent" />
              </AppLink>
            </p>
          ) : null}
        </div>
      ) : null}

      {requested && !requestedFound ? (
        <p
          role="status"
          className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-950"
        >
          <T k="doc.versions.badVersion" />
        </p>
      ) : null}

      <p className="max-w-prose rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-800">
        <T k="doc.originalPrevails" />
      </p>

      {version ? (
        <>
          <VersionContent versionId={version.id} version={version}>
            {versions.length > 1 ? (
              <section aria-labelledby="versions-title">
                <h2 id="versions-title" className="text-xl font-bold text-slate-900">
                  <T k="doc.versions.title" />
                </h2>
                <ul className="mt-3 space-y-2">
                  {versions.map((v) => (
                    <li key={v.id} className="flex flex-wrap items-center gap-3">
                      <AppLink
                        to={`/bylaws/${encodeURIComponent(instrument.slug)}`}
                        extra={{ v: v.id }}
                        aria-current={v.id === version.id ? 'true' : undefined}
                        className={`underline underline-offset-4 ${v.id === version.id ? 'font-bold text-slate-900' : 'text-green-700'}`}
                      >
                        {v.label ?? t('doc.versions.unlabelled')}
                      </AppLink>
                      <LegalStatusBadge status={v.legalStatus} />
                      {v.effectiveFrom ? (
                        <span className="text-sm text-slate-700">
                          <T k="result.effective" params={{ date: v.effectiveFrom.slice(0, 10) }} />
                        </span>
                      ) : null}
                      {v.id === version.id ? (
                        <span className="text-sm font-semibold">
                          <T k="doc.versions.current" />
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </VersionContent>
        </>
      ) : null}

      <p>
        <AppLink to="/bylaws" className="font-medium text-green-700 underline underline-offset-4">
          <T k="doc.back" />
        </AppLink>
      </p>
    </article>
  );
}
