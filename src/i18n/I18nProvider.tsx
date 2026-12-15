import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useAppParams } from '../lib/appParams';
import { getLanguage, type LanguageCode, type LanguageInfo } from './languages';
import { translate, type MessageKey } from './messages';

interface I18nValue {
  language: LanguageCode;
  languageInfo: LanguageInfo;
  setLanguage: (code: LanguageCode) => void;
  /** Plain string (for attributes, titles). Falls back to English silently. */
  t: (key: MessageKey, params?: Record<string, string>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const { language, update } = useAppParams();

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string>) => translate(language, key, params).text,
    [language],
  );
  const setLanguage = useCallback((code: LanguageCode) => update({ lang: code }), [update]);

  const value = useMemo<I18nValue>(
    () => ({ language, languageInfo: getLanguage(language), setLanguage, t }),
    [language, setLanguage, t],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/**
 * Visible text. When a string has no translation in the selected language it renders the English
 * fallback inside <span lang="en"> so screen readers pronounce it correctly (WCAG 3.1.2).
 */
export function T({ k, params }: { k: MessageKey; params?: Record<string, string> }) {
  const { language } = useI18n();
  const { text, fellBack } = translate(language, k, params);
  return fellBack && language !== 'en' ? <span lang="en">{text}</span> : <>{text}</>;
}
