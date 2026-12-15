import { Outlet } from 'react-router';
import { T, useI18n } from '../../i18n/I18nProvider';
import { useRepositories } from '../../data/RepositoriesProvider';
import { isPublicDemo } from '../../lib/demo';
import { Footer } from './Footer';
import { Header } from './Header';
import { LanguageNotice } from './LanguageNotice';
import { MunicipalityBanner } from './MunicipalityBanner';
import { RouteAnnouncer } from './RouteAnnouncer';

export function AppShell() {
  const { t } = useI18n();
  const { source } = useRepositories();
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-semibold text-slate-900 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('a11y.skipToContent')}
      </a>
      {source === 'fixtures' && (
        <div
          role="note"
          data-testid="fixture-banner"
          className="bg-red-900 px-4 py-2 text-center text-sm font-semibold text-white"
        >
          <T k={isPublicDemo() ? 'demo.banner' : 'fixtures.banner'} />
        </div>
      )}
      <Header />
      <MunicipalityBanner />
      <LanguageNotice />
      <RouteAnnouncer />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6"
      >
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
