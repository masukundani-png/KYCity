import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAppParams } from '../../lib/appParams';
import { useRepositories } from '../../data/RepositoriesProvider';
import { DEFAULT_METRO_SLUG, type Category, type Municipality } from './types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; municipalities: Municipality[]; categories: Category[] };

interface MunicipalityValue {
  load: LoadState;
  /** The municipality named by the address (default: the pilot). Undefined while loading OR if unknown. */
  selected: Municipality | undefined;
  /** True when the address names a slug that is not in the directory. We never fall back silently. */
  unknownSlug: boolean;
  setMunicipality: (slug: string) => void;
  reload: () => void;
}

const MunicipalityContext = createContext<MunicipalityValue | null>(null);

export function MunicipalityProvider({ children }: { children: ReactNode }) {
  const { directory } = useRepositories();
  const { metroSlug, update } = useAppParams();
  const [attempt, setAttempt] = useState(0);
  // The result is tagged with the attempt that produced it; a stale tag means "still loading".
  const [result, setResult] = useState<{ attempt: number; state: LoadState } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([directory.listMunicipalities(), directory.listCategories()])
      .then(([municipalities, categories]) => {
        if (!cancelled)
          setResult({ attempt, state: { status: 'ready', municipalities, categories } });
      })
      .catch(() => {
        if (!cancelled) setResult({ attempt, state: { status: 'error' } });
      });
    return () => {
      cancelled = true;
    };
  }, [directory, attempt]);

  const load = useMemo<LoadState>(
    () => (result?.attempt === attempt ? result.state : { status: 'loading' }),
    [result, attempt],
  );

  const setMunicipality = useCallback((slug: string) => update({ metro: slug }), [update]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo<MunicipalityValue>(() => {
    const selected =
      load.status === 'ready' ? load.municipalities.find((m) => m.slug === metroSlug) : undefined;
    return {
      load,
      selected,
      unknownSlug: load.status === 'ready' && selected === undefined,
      setMunicipality,
      reload,
    };
  }, [load, metroSlug, setMunicipality, reload]);

  return <MunicipalityContext.Provider value={value}>{children}</MunicipalityContext.Provider>;
}

export function useMunicipality(): MunicipalityValue {
  const ctx = useContext(MunicipalityContext);
  if (!ctx) throw new Error('useMunicipality must be used inside <MunicipalityProvider>');
  return ctx;
}

export function useDirectory(): { municipalities: Municipality[]; categories: Category[] } {
  const { load } = useMunicipality();
  return load.status === 'ready'
    ? { municipalities: load.municipalities, categories: load.categories }
    : { municipalities: [], categories: [] };
}

export { DEFAULT_METRO_SLUG };
