import { useId, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useI18n } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { buildSearch, useAppParams } from '../../lib/appParams';
import { AppLink } from '../AppLink';
import { LanguageSelector } from './LanguageSelector';
import { MunicipalitySelector } from './MunicipalitySelector';

const NAV: { to: string; key: MessageKey; end?: boolean }[] = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/bylaws', key: 'nav.bylaws' },
  { to: '/ask', key: 'nav.ask' },
  { to: '/notices', key: 'nav.notices' },
  { to: '/services', key: 'nav.services' },
  { to: '/about', key: 'nav.about' },
];

export function Header() {
  const { t } = useI18n();
  const { metroSlug, language } = useAppParams();
  const { pathname } = useLocation();
  // The menu is open for a specific path, so navigating naturally closes it (no effect needed).
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const menuId = useId();

  const search = buildSearch(metroSlug, language);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `block rounded-lg px-3 py-2.5 text-base font-medium ${
      isActive ? 'bg-white/15 text-white' : 'text-slate-100 hover:bg-white/10'
    }`;

  return (
    <header className="bg-navy-900 text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 py-3">
          <AppLink to="/" className="flex items-center gap-2.5 rounded-lg py-1 text-xl font-bold">
            <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <rect width="32" height="32" rx="7" fill="#12304d" />
              <path d="M7 24V12l9-5 9 5v12h-6v-7h-6v7z" fill="#3ecf8e" />
            </svg>
            {t('app.name')}
          </AppLink>
          <button
            type="button"
            className="inline-flex min-h-11 items-center rounded-lg border border-white/40 px-3 text-base font-medium md:hidden"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpenPath(open ? null : pathname)}
          >
            {open ? t('a11y.closeMenu') : t('a11y.openMenu')}
          </button>
        </div>

        <nav
          id={menuId}
          aria-label={t('nav.primary')}
          className={`${open ? 'block' : 'hidden'} pb-3 md:block md:pb-0`}
        >
          <ul className="flex flex-col gap-1 md:flex-row md:flex-wrap">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={{ pathname: item.to, search }} end={item.end} className={linkClass}>
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="grid gap-3 py-4 sm:grid-cols-2">
          <MunicipalitySelector />
          <LanguageSelector />
        </div>
      </div>
    </header>
  );
}
