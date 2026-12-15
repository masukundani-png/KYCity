import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { DEFAULT_LANGUAGE, isLanguageCode, type LanguageCode } from '../i18n/languages';
import { DEFAULT_METRO_SLUG } from '../features/municipalities/types';

/**
 * Municipality and language live in the page address (?metro=…&lang=…), not in cookies or storage:
 * links are shareable, nothing is persisted on the device, and no consent is needed.
 */
export function buildSearch(
  metroSlug: string,
  language: LanguageCode,
  extra?: Record<string, string>,
): string {
  const p = new URLSearchParams();
  if (metroSlug !== DEFAULT_METRO_SLUG) p.set('metro', metroSlug);
  if (language !== DEFAULT_LANGUAGE) p.set('lang', language);
  for (const [k, v] of Object.entries(extra ?? {})) if (v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function useAppParams() {
  const [params, setParams] = useSearchParams();
  const langParam = params.get('lang');
  const metroSlug = params.get('metro') ?? DEFAULT_METRO_SLUG;
  const language: LanguageCode = isLanguageCode(langParam) ? langParam : DEFAULT_LANGUAGE;

  const update = useCallback(
    (changes: { metro?: string; lang?: LanguageCode }) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (changes.metro !== undefined) {
          if (changes.metro === DEFAULT_METRO_SLUG) next.delete('metro');
          else next.set('metro', changes.metro);
        }
        if (changes.lang !== undefined) {
          if (changes.lang === DEFAULT_LANGUAGE) next.delete('lang');
          else next.set('lang', changes.lang);
        }
        return next;
      });
    },
    [setParams],
  );

  return { metroSlug, language, update };
}
