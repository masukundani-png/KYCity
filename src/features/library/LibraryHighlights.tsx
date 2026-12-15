import { useCallback, useMemo } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useRepositories } from '../../data/RepositoriesProvider';
import { T } from '../../i18n/I18nProvider';
import { useLoad } from '../../lib/useLoad';
import { shortMunicipalityName, type Municipality } from '../municipalities/types';
import { SearchResultCard } from './SearchResultCard';

/** Home-page list: current-law documents only (scope 'current'), for ONE live municipality. */
export function LibraryHighlights({
  municipality,
  limit,
}: {
  municipality: Municipality;
  limit: number;
}) {
  const { library } = useRepositories();
  const query = useMemo(
    () => ({
      municipalityId: municipality.id,
      query: '',
      scope: 'current' as const,
      limit,
      offset: 0,
    }),
    [municipality.id, limit],
  );
  const run = useCallback(() => library.search(query), [library, query]);
  const load = useLoad(JSON.stringify(query), run);

  if (load.status === 'loading') return <p role="status">…</p>;
  if (load.status === 'error')
    return (
      <p role="alert" className="font-medium text-red-900">
        <T k="home.recent.loadError" />
      </p>
    );
  if (load.data.items.length === 0)
    return (
      <EmptyState>
        <T
          k="home.recent.empty"
          params={{ municipality: shortMunicipalityName(municipality.name) }}
        />
      </EmptyState>
    );
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {load.data.items.map((r) => (
        <SearchResultCard key={`${r.instrumentId}:${r.versionId}`} r={r} />
      ))}
    </ul>
  );
}
