import { ConfigError } from './lib/supabase/config';

/** Shown instead of the app when configuration is missing or unsafe. Lists variable names, never values. */
export function ConfigErrorScreen({ error }: { error: unknown }) {
  const problems =
    error instanceof ConfigError ? error.problems : ['An unexpected start-up error occurred.'];
  return (
    <main className="mx-auto max-w-2xl p-8" role="alert">
      <h1 className="text-2xl font-bold text-red-900">Application is not configured</h1>
      <p className="mt-3 text-slate-800">
        The application cannot start safely. Fix the following and reload:
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-900">
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-slate-700">See README.md → “Local setup” and .env.example.</p>
    </main>
  );
}
