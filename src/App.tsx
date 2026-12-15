import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { AskPage } from './pages/AskPage';
import { isPublicDemo } from './lib/demo';
import { T } from './i18n/I18nProvider';
import { PageHeading } from './components/ui/PageHeading';
import { HomePage } from './pages/HomePage';
import { BylawDetailPage, BylawsPage, CategoryPage } from './pages/LibraryPages';
import { NoticesPage } from './pages/NoticesPage';
import { ServicesPage } from './pages/ServicesPage';
import { AboutPage, NotFoundPage } from './pages/StaticPages';

const AdminOverviewPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminOverviewPage })),
);
const AdminInstrumentsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminInstrumentsPage })),
);
const AdminVersionsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminVersionsPage })),
);
const AdminSourcesPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminSourcesPage })),
);
const AdminClausesPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminClausesPage })),
);
const AdminTranslationsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminTranslationsPage })),
);
const AdminReviewQueuePage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminReviewQueuePage })),
);
const AdminAuditPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminAuditPage })),
);

function AdminSuspense({ children }: { children: React.ReactNode }) {
  // Public demo: no staff console and no fake sign-in. Children are never rendered, so the admin code
  // chunk is never even downloaded.
  if (isPublicDemo()) {
    return (
      <div data-testid="demo-admin-off">
        <PageHeading>
          <T k="demo.admin.title" />
        </PageHeading>
        <p className="max-w-prose text-slate-800">
          <T k="demo.admin.body" />
        </p>
      </div>
    );
  }
  return (
    <Suspense
      fallback={
        <p role="status" className="text-slate-700">
          Loading admin console…
        </p>
      }
    >
      {children}
    </Suspense>
  );
}

/** Public routes (docs/CLAUDE_CODE_BRIEF.md §5) and staff admin routes (§6, behind role checks). */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="bylaws" element={<BylawsPage />} />
        <Route path="bylaws/:slug" element={<BylawDetailPage />} />
        <Route path="categories/:slug" element={<CategoryPage />} />
        <Route path="ask" element={<AskPage />} />
        <Route path="notices" element={<NoticesPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="about" element={<AboutPage />} />

        <Route
          path="admin"
          element={
            <AdminSuspense>
              <AdminOverviewPage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/instruments"
          element={
            <AdminSuspense>
              <AdminInstrumentsPage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/versions"
          element={
            <AdminSuspense>
              <AdminVersionsPage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/sources"
          element={
            <AdminSuspense>
              <AdminSourcesPage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/clauses"
          element={
            <AdminSuspense>
              <AdminClausesPage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/translations"
          element={
            <AdminSuspense>
              <AdminTranslationsPage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/review-queue"
          element={
            <AdminSuspense>
              <AdminReviewQueuePage />
            </AdminSuspense>
          }
        />
        <Route
          path="admin/audit"
          element={
            <AdminSuspense>
              <AdminAuditPage />
            </AdminSuspense>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
