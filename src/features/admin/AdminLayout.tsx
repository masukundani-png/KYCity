import {
  type FormEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { NavLink } from 'react-router';
import { AppLink } from '../../components/AppLink';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/buttons';
import { Card } from '../../components/ui/Card';
import { PageHeading } from '../../components/ui/PageHeading';
import { useRepositories } from '../../data/RepositoriesProvider';
import { useAppParams } from '../../lib/appParams';
import { buildSearch } from '../../lib/appParams';
import { type AdminRole, type StaffSession } from './types';

interface AdminContextValue {
  session: StaffSession;
  refreshSession: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdminSession(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdminSession must be used inside <AdminLayout>');
  return ctx;
}

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview & Notices/Services', end: true },
  { to: '/admin/instruments', label: 'Instruments' },
  { to: '/admin/versions', label: 'Versions & Upload' },
  { to: '/admin/sources', label: 'Sources' },
  { to: '/admin/clauses', label: 'Clauses' },
  { to: '/admin/translations', label: 'Translations' },
  { to: '/admin/review-queue', label: 'Review queue' },
  { to: '/admin/audit', label: 'Audit log' },
];

const ALL_ROLES: AdminRole[] = [
  'content_editor',
  'legal_reviewer',
  'translator',
  'publisher',
  'admin',
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { admin, source } = useRepositories();
  const { metroSlug, language } = useAppParams();
  const [session, setSession] = useState<StaffSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedFixtureRoles, setSelectedFixtureRoles] = useState<AdminRole[]>(['admin']);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const s = await admin.getSession();
      setSession(s);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, [admin]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => admin.getSession())
      .then((s) => {
        if (!cancelled) {
          setSession(s);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [admin]);

  const handlePasswordSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const s = await admin.signIn(email, password);
      setSession(s);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  };

  const handleFixtureRoleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!admin.signInFixtureRole) return;
    try {
      const s = await admin.signInFixtureRole(selectedFixtureRoles);
      setSession(s);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Fixture sign-in failed');
    }
  };

  const handleSignOut = async () => {
    await admin.signOut();
    setSession(null);
  };

  const search = buildSearch(metroSlug, language);

  if (loading) {
    return (
      <p role="status" className="text-slate-700">
        Checking staff session…
      </p>
    );
  }

  if (!session || session.roles.length === 0) {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <PageHeading intro="Restricted workflow for verified ingestion, legal review, translation review, and publication.">
          Staff admin sign-in
        </PageHeading>
        {authError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
          >
            {authError}
          </div>
        ) : null}
        {session && session.roles.length === 0 ? (
          <Card className="space-y-3 border-amber-400 bg-amber-50">
            <p className="text-sm font-semibold text-amber-950">
              Signed in as {session.email}, but no staff role is assigned in <code>user_roles</code>
              .
            </p>
            <Button variant="secondary" onClick={handleSignOut}>
              Sign out
            </Button>
          </Card>
        ) : (
          <>
            <Card>
              <form onSubmit={handlePasswordSignIn} className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Supabase staff account</h2>
                <div>
                  <label
                    htmlFor="admin-email"
                    className="mb-1 block text-sm font-semibold text-slate-900"
                  >
                    Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1 block text-sm font-semibold text-slate-900"
                  >
                    Password
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit">Sign in</Button>
              </form>
            </Card>

            {source === 'fixtures' && admin.signInFixtureRole ? (
              <Card className="border-red-300 bg-red-50/40">
                <form onSubmit={handleFixtureRoleSignIn} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Development fixture session (no database)
                    </h2>
                    <p className="mt-1 text-sm text-slate-700">
                      Test role enforcement and workflow transitions in-memory without Supabase.
                    </p>
                  </div>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold text-slate-900">Active roles</legend>
                    <div className="flex flex-wrap gap-3">
                      {ALL_ROLES.map((role) => {
                        const checked = selectedFixtureRoles.includes(role);
                        return (
                          <label
                            key={role}
                            className="inline-flex items-center gap-2 text-sm text-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedFixtureRoles((prev) =>
                                  e.target.checked
                                    ? [...prev, role]
                                    : prev.filter((r) => r !== role),
                                )
                              }
                            />
                            {role}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={selectedFixtureRoles.length === 0}
                  >
                    Enter fixture staff console
                  </Button>
                </form>
              </Card>
            ) : null}
          </>
        )}
        <p className="text-sm">
          <AppLink to="/" className="underline underline-offset-4">
            Return to public site
          </AppLink>
        </p>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={{ session, refreshSession }}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">{session.email}</span>
            {session.roles.map((r) => (
              <Badge key={r} tone="info">
                {r}
              </Badge>
            ))}
            {session.isFixtureSession ? <Badge tone="warning">Fixture session</Badge> : null}
          </div>
          <Button variant="secondary" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>

        <nav aria-label="Admin sections" className="border-b border-slate-300 pb-3">
          <ul className="flex flex-wrap gap-2">
            {ADMIN_NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={{ pathname: item.to, search }}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-10 items-center rounded-lg px-3 py-1.5 text-sm font-medium ${
                      isActive
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {children}
      </div>
    </AdminContext.Provider>
  );
}
