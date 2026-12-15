import { useCallback, useState } from 'react';
import { ExternalLink } from '../components/ExternalLink';
import { Badge, type Tone } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeading } from '../components/ui/PageHeading';
import { useRepositories } from '../data/RepositoriesProvider';
import type { NoticeRecord } from '../features/civic/types';
import { T, useI18n } from '../i18n/I18nProvider';
import { useLoad } from '../lib/useLoad';
import { usePageTitle } from '../lib/usePageTitle';
import { MunicipalityGate } from './MunicipalityGate';

const STATUS_TONE: Record<'open_for_comment' | 'published' | 'closed', Tone> = {
  open_for_comment: 'success',
  published: 'info',
  closed: 'neutral',
};

const STATUS_GLYPH: Record<'open_for_comment' | 'published' | 'closed', string> = {
  open_for_comment: '●',
  published: '◆',
  closed: '■',
};

function NoticesList({ municipalityId }: { municipalityId: string }) {
  const { t } = useI18n();
  const { civic } = useRepositories();
  const [filter, setFilter] = useState<'all' | 'open_for_comment' | 'published' | 'closed'>('all');

  const loadNotices = useCallback(() => civic.listNotices(municipalityId), [civic, municipalityId]);
  const state = useLoad(`notices:${municipalityId}`, loadNotices);

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-slate-700">
        <T k="lib.results.loading" />
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
        <T k="notices.loadError" />
      </div>
    );
  }

  const visible = state.data.filter((n) => filter === 'all' || n.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="notices-status-filter" className="text-sm font-semibold text-slate-900">
          {t('notices.filter.label')}
        </label>
        <select
          id="notices-status-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          className="min-h-11 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
        >
          <option value="all">{t('notices.filter.all')}</option>
          <option value="open_for_comment">{t('notices.status.open_for_comment')}</option>
          <option value="published">{t('notices.status.published')}</option>
          <option value="closed">{t('notices.status.closed')}</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <EmptyState>
          <T k="section.pending" />
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {visible.map((notice) => (
            <NoticeCard key={notice.id} notice={notice} />
          ))}
        </ul>
      )}
    </div>
  );
}

function NoticeCard({ notice }: { notice: NoticeRecord }) {
  const { t } = useI18n();
  const statusKey =
    notice.status === 'open_for_comment' || notice.status === 'closed'
      ? notice.status
      : 'published';
  // A deadline is shown ONLY when both commentDeadline and verifiedAt are explicitly present.
  const hasVerifiedDeadline = Boolean(notice.commentDeadline && notice.verifiedAt);

  return (
    <Card as="li" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={STATUS_TONE[statusKey]} glyph={STATUS_GLYPH[statusKey]}>
          {t(`notices.status.${statusKey}`)}
        </Badge>
        {notice.publishedAt ? (
          <span className="text-sm text-slate-700">
            {t('notices.published', { date: notice.publishedAt })}
          </span>
        ) : null}
      </div>
      <h2 className="text-xl font-bold text-slate-900">{notice.title}</h2>
      {notice.summary ? <p className="max-w-prose text-slate-800">{notice.summary}</p> : null}
      <p
        className={`text-sm font-medium ${hasVerifiedDeadline ? 'text-green-900' : 'text-slate-700'}`}
      >
        {hasVerifiedDeadline
          ? t('notices.deadline.verified', { date: notice.commentDeadline! })
          : t('notices.deadline.unverified')}
      </p>
      <p className="text-sm">
        <ExternalLink href={notice.sourceUrl}>{t('notices.sourceLink')}</ExternalLink>
      </p>
    </Card>
  );
}

export function NoticesPage() {
  const { t } = useI18n();
  usePageTitle(t('notices.title'));
  return (
    <>
      <PageHeading intro={<T k="notices.intro" />}>
        <T k="notices.title" />
      </PageHeading>
      <MunicipalityGate>{(m) => <NoticesList municipalityId={m.id} />}</MunicipalityGate>
    </>
  );
}
