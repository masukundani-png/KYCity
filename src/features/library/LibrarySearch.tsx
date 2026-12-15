import { useCallback, useMemo, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ExternalLink } from '../../components/ExternalLink';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/buttons';
import { useRepositories } from '../../data/RepositoriesProvider';
import { T, useI18n } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { useLoad } from '../../lib/useLoad';
import { useDirectory } from '../municipalities/MunicipalityProvider';
import { shortMunicipalityName, type Category, type Municipality } from '../municipalities/types';
import { groupOf, SearchResultCard, type ResultGroup } from './SearchResultCard';
import { MAX_QUERY_LENGTH, PAGE_SIZE, SEARCH_SCOPES, type SearchScope } from './types';

const MAX_PAGE = 1000;
const inputClass =
  'min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-base';

export function parseScope(v: string | null): SearchScope {
  return SEARCH_SCOPES.find((s) => s === v) ?? 'current';
}
export function parsePage(v: string | null): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= MAX_PAGE ? n : 1;
}

const GROUP_KEY: Record<ResultGroup, MessageKey> = {
  current: 'lib.group.current',
  draft: 'lib.group.draft',
  historical: 'lib.group.historical',
  inforceOther: 'lib.group.inforceOther',
  unknown: 'lib.group.unknown',
};

/**
 * Search/browse for ONE live municipality (the caller has already passed MunicipalityGate). All state is in
 * the address: q, status (scope), category, page. Inputs are whitelisted/clamped before use.
 */
export function LibrarySearch({
  municipality,
  category,
}: {
  municipality: Municipality;
  /** Fixed topic (category page). When absent, a topic filter is offered. */
  category?: Category;
}) {
  const { t } = useI18n();
  const { library } = useRepositories();
  const { categories } = useDirectory();
  const [params, setParams] = useSearchParams();

  const q = (params.get('q') ?? '').trim().slice(0, MAX_QUERY_LENGTH);
  const scope = parseScope(params.get('status'));
  const page = parsePage(params.get('page'));
  const catParam = category ? null : params.get('category');
  const filterCategory = category ?? categories.find((c) => c.slug === catParam);
  const unknownCategory = !category && !!catParam && !filterCategory;

  const query = useMemo(
    () => ({
      municipalityId: municipality.id,
      query: q,
      categoryId: filterCategory?.id,
      scope,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    [municipality.id, q, filterCategory?.id, scope, page],
  );
  const key = JSON.stringify(query);
  const run = useCallback(() => library.search(query), [library, query]);
  const load = useLoad(key, run);

  const go = (changes: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) {
        if (v === null || v === '') next.delete(k);
        else next.set(k, v);
      }
      if (!('page' in changes)) next.delete('page');
      return next;
    });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('q') ?? '')
      .trim()
      .slice(0, MAX_QUERY_LENGTH);
    go({ q: text });
  };

  const pageHref = (p: number) => {
    const next = new URLSearchParams(params);
    if (p <= 1) next.delete('page');
    else next.set('page', String(p));
    const s = next.toString();
    return { search: s ? `?${s}` : '' };
  };

  const name = shortMunicipalityName(municipality.name);

  return (
    <div className="space-y-6">
      <form
        role="search"
        key={q}
        onSubmit={onSubmit}
        className="space-y-4 rounded-xl border border-slate-300 bg-white p-4"
      >
        <div>
          <label htmlFor="library-q" className="mb-1 block font-semibold text-slate-900">
            {t('lib.search.label')}
          </label>
          <input
            id="library-q"
            name="q"
            type="search"
            maxLength={MAX_QUERY_LENGTH}
            autoComplete="off"
            defaultValue={q}
            aria-describedby="library-q-hint"
            className={inputClass}
          />
          <p id="library-q-hint" className="mt-1 text-sm text-slate-700">
            <T k="lib.search.hint" />
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="library-status" className="mb-1 block font-semibold text-slate-900">
              {t('lib.scope.label')}
            </label>
            <select
              id="library-status"
              value={scope}
              onChange={(e) => go({ status: e.target.value === 'current' ? null : e.target.value })}
              className={inputClass}
            >
              {SEARCH_SCOPES.map((s) => (
                <option key={s} value={s}>
                  {t(`lib.scope.${s}` as MessageKey)}
                </option>
              ))}
            </select>
          </div>
          {category ? null : (
            <div>
              <label htmlFor="library-category" className="mb-1 block font-semibold text-slate-900">
                {t('lib.category.label')}
              </label>
              <select
                id="library-category"
                value={filterCategory?.slug ?? ''}
                onChange={(e) => go({ category: e.target.value })}
                className={inputClass}
              >
                <option value="">{t('lib.category.all')}</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {scope !== 'current' ? (
          <p className="text-sm font-medium text-amber-900">
            <T k="lib.scope.note" />
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{t('lib.search.submit')}</Button>
          {q ? (
            <Button type="button" variant="secondary" onClick={() => go({ q: null })}>
              {t('lib.search.clear')}
            </Button>
          ) : null}
        </div>
      </form>

      {unknownCategory ? (
        <p
          role="status"
          className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-950"
        >
          <T k="lib.category.unknown" params={{ slug: (catParam ?? '').slice(0, 80) }} />
        </p>
      ) : null}

      <section aria-labelledby="library-results-title">
        <h2 id="library-results-title" className="sr-only">
          <T k="lib.results.title" />
        </h2>
        {renderResults()}
      </section>
    </div>
  );

  function renderResults() {
    if (load.status === 'loading')
      return (
        <p role="status">
          <T k="lib.results.loading" />
        </p>
      );
    if (load.status === 'error')
      return (
        <p role="alert" className="font-medium text-red-900">
          <T k="lib.results.error" />
        </p>
      );
    const { items, total } = load.data;
    if (items.length === 0 && total > 0)
      return (
        <div role="status" className="space-y-3">
          <p>
            <T k="lib.results.badPage" params={{ page: String(page) }} />
          </p>
          <Link
            to={pageHref(1)}
            className="font-medium text-green-700 underline underline-offset-4"
          >
            <T k="lib.results.firstPage" />
          </Link>
        </div>
      );
    if (items.length === 0)
      return (
        <div role="status" className="space-y-3">
          <EmptyState>
            <T
              k={q ? 'lib.results.none' : 'lib.results.noneBrowse'}
              params={{ municipality: name }}
            />
          </EmptyState>
          <p>
            <ExternalLink href={municipality.officialWebsiteUrl}>
              <T k="lib.results.officialLink" params={{ municipality: name }} />
            </ExternalLink>
          </p>
        </div>
      );

    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const from = (page - 1) * PAGE_SIZE + 1;
    const to = from + items.length - 1;

    const groups: { group: ResultGroup; rows: typeof items }[] = [];
    for (const r of items) {
      const g = groupOf(r);
      const last = groups[groups.length - 1];
      if (last && last.group === g) last.rows.push(r);
      else groups.push({ group: g, rows: [r] });
    }

    return (
      <div className="space-y-6">
        <p role="status" aria-live="polite" className="font-medium text-slate-900">
          <T
            k="lib.results.range"
            params={{ from: String(from), to: String(to), total: String(total) }}
          />
        </p>
        {groups.map(({ group, rows }) => (
          <div key={group} className="space-y-3">
            {scope === 'all' ? (
              <h3 className="text-xl font-bold text-slate-900">
                <T k={GROUP_KEY[group]} />
              </h3>
            ) : null}
            <ul className="grid gap-4">
              {rows.map((r) => (
                <SearchResultCard key={`${r.instrumentId}:${r.versionId}`} r={r} />
              ))}
            </ul>
          </div>
        ))}
        {pages > 1 ? (
          <nav aria-label={t('lib.page.nav')} className="flex flex-wrap items-center gap-4">
            {page > 1 ? (
              <Link
                to={pageHref(page - 1)}
                rel="prev"
                className="font-medium text-green-700 underline underline-offset-4"
              >
                <T k="lib.page.prev" />
              </Link>
            ) : null}
            <span className="text-slate-800">
              <T k="lib.page.current" params={{ page: String(page), pages: String(pages) }} />
            </span>
            {page < pages ? (
              <Link
                to={pageHref(page + 1)}
                rel="next"
                className="font-medium text-green-700 underline underline-offset-4"
              >
                <T k="lib.page.next" />
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    );
  }
}
