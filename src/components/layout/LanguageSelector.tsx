import { useId } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { LANGUAGES, isLanguageCode } from '../../i18n/languages';

export const selectClass =
  'min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-base text-slate-900';

/** Present on every page (header). Shows each language's truthful interface-translation status. */
export function LanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-200">
        {t('lang.label')}
      </label>
      <select
        id={id}
        className={selectClass}
        value={language}
        onChange={(e) => {
          if (isLanguageCode(e.target.value)) setLanguage(e.target.value);
        }}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.nativeName} — {t(`lang.status.${l.uiStatus}` as const)}
          </option>
        ))}
      </select>
    </div>
  );
}
