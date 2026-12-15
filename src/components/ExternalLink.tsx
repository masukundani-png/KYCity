import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';

/** Only https URLs are ever rendered as links (defence in depth; the database enforces this too). */
export function isSafeHttpsUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function ExternalLink({ href, children }: { href: string | null; children: ReactNode }) {
  const { t } = useI18n();
  if (!isSafeHttpsUrl(href)) return <>{children}</>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-green-700 underline underline-offset-4 hover:text-green-800"
    >
      {children}
      <span className="sr-only"> {t('a11y.externalLink')}</span>
      <span aria-hidden="true"> ↗</span>
    </a>
  );
}
