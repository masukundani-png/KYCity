import type { UiTranslationStatus } from '../lib/supabase/database.types';

export type LanguageCode = 'en' | 'zu' | 'st' | 'tn' | 'af';

export interface LanguageInfo {
  code: LanguageCode;
  name: string;
  nativeName: string;
  /**
   * Truthful provenance of the INTERFACE strings for this language. Mirrors `languages.ui_translation_status`
   * (supabase/migrations/0004_reference_data.sql); a test keeps both in step. Only change a value to
   * 'human_reviewed' after a competent human speaker has signed it off (PRD release gate 5).
   */
  uiStatus: UiTranslationStatus;
}

export const LANGUAGES: readonly LanguageInfo[] = [
  { code: 'en', name: 'English', nativeName: 'English', uiStatus: 'source' },
  { code: 'zu', name: 'isiZulu', nativeName: 'isiZulu', uiStatus: 'machine_draft' },
  { code: 'st', name: 'Sesotho', nativeName: 'Sesotho', uiStatus: 'machine_draft' },
  { code: 'tn', name: 'Setswana', nativeName: 'Setswana', uiStatus: 'machine_draft' },
  { code: 'af', name: 'Afrikaans', nativeName: 'Afrikaans', uiStatus: 'machine_draft' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function isLanguageCode(value: string | null | undefined): value is LanguageCode {
  return LANGUAGES.some((l) => l.code === value);
}

export function getLanguage(code: LanguageCode): LanguageInfo {
  // LANGUAGES always contains every LanguageCode; fall back defensively.
  return LANGUAGES.find((l) => l.code === code) ?? (LANGUAGES[0] as LanguageInfo);
}
