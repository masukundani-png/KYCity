import { AppLink } from '../../components/AppLink';
import { Card } from '../../components/ui/Card';
import { LegalStatusBadge } from '../../components/ui/LegalStatusBadge';
import { T } from '../../i18n/I18nProvider';
import { Highlight } from './Highlight';
import type { SearchResult } from './types';

export type ResultGroup = 'current' | 'draft' | 'historical' | 'inforceOther' | 'unknown';

/** Mirrors the group order used by public.search_library. */
export function groupOf(r: Pick<SearchResult, 'isCurrentLaw' | 'legalStatus'>): ResultGroup {
  if (r.isCurrentLaw) return 'current';
  switch (r.legalStatus) {
    case 'draft':
      return 'draft';
    case 'repealed':
    case 'superseded':
      return 'historical';
    case 'in_force':
      return 'inforceOther';
    case 'unknown':
      return 'unknown';
  }
}

export function SearchResultCard({ r }: { r: SearchResult }) {
  const clauseLabel =
    r.clauseNumber && r.clauseHeading ? (
      <T k="result.clause" params={{ number: r.clauseNumber, heading: r.clauseHeading }} />
    ) : r.clauseNumber ? (
      <T k="result.clauseNumberOnly" params={{ number: r.clauseNumber }} />
    ) : r.clauseHeading ? (
      <T k="result.clauseHeadingOnly" params={{ heading: r.clauseHeading }} />
    ) : null;

  return (
    <Card as="li">
      <h3 className="text-lg font-semibold text-slate-900">
        <AppLink
          to={`/bylaws/${encodeURIComponent(r.slug)}`}
          extra={{ v: r.versionId }}
          hash={r.clauseId ? `#clause-${r.clauseId}` : undefined}
          className="underline underline-offset-4"
        >
          {r.title}
        </AppLink>
      </h3>
      {r.shortDescription ? <p className="mt-1 text-slate-800">{r.shortDescription}</p> : null}
      {r.matchKind === 'clause' && (clauseLabel || r.snippet) ? (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
          {clauseLabel ? <p className="font-semibold text-slate-900">{clauseLabel}</p> : null}
          {r.snippet ? (
            <p className="mt-1 whitespace-pre-wrap">
              …<Highlight text={r.snippet} />…
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <LegalStatusBadge status={r.legalStatus} />
        {r.versionLabel ? (
          <span className="text-sm text-slate-700">
            <T k="result.version" params={{ label: r.versionLabel }} />
          </span>
        ) : null}
        {r.effectiveFrom ? (
          <span className="text-sm text-slate-700">
            <T k="result.effective" params={{ date: r.effectiveFrom.slice(0, 10) }} />
          </span>
        ) : null}
      </div>
      {r.legalStatus === 'in_force' && !r.isCurrentLaw ? (
        <p className="mt-2 text-sm font-medium text-amber-900">
          <T k="result.notCurrent" />
        </p>
      ) : null}
    </Card>
  );
}
