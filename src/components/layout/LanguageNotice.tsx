import { useI18n } from '../../i18n/I18nProvider';
import { translate } from '../../i18n/messages';
import { getLanguage } from '../../i18n/languages';

/**
 * Accurate labelling of interface translation (BRD BR-013 / RULE-08 / NFR-010): when a non-English
 * interface language is chosen and it has not been human-reviewed, say so, in English as well.
 */
export function LanguageNotice() {
  const { language } = useI18n();
  const info = getLanguage(language);
  if (info.uiStatus === 'source' || info.uiStatus === 'human_reviewed') return null;
  const text = translate('en', 'lang.banner', { language: info.name }).text;
  return (
    <div
      role="note"
      className="border-b border-amber-400 bg-amber-50"
      data-testid="language-notice"
    >
      <p lang="en" className="mx-auto max-w-6xl px-4 py-3 text-sm text-amber-950 sm:px-6">
        {text}
      </p>
    </div>
  );
}
