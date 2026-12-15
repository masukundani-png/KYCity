import { useEffect, useState } from 'react';

export type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

/**
 * Runs an async loader keyed by `key`. A result produced for a different key is never returned (it reads
 * as loading), so a slow response for a previous municipality/query can never be shown for the current one.
 * `fn` must be memoised by the caller (useCallback) and must close over exactly what `key` describes.
 */
export function useLoad<T>(key: string, fn: () => Promise<T>): Load<T> {
  const [result, setResult] = useState<{
    key: string;
    load: Exclude<Load<T>, { status: 'loading' }>;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(fn)
      .then((data) => !cancelled && setResult({ key, load: { status: 'ready', data } }))
      .catch(() => !cancelled && setResult({ key, load: { status: 'error' } }));
    return () => {
      cancelled = true;
    };
  }, [key, fn]);
  return result?.key === key ? result.load : { status: 'loading' };
}
