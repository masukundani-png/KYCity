/**
 * Strict Supabase browser configuration.
 *
 * Rules (docs/CLAUDE_CODE_BRIEF.md §10, NFR-001):
 *  - Missing or malformed variables are a hard error, never a silent default.
 *  - Only a public anon/publishable key may ever reach the browser. A service-role/secret key — whether
 *    as the key itself or in any VITE_* variable — aborts startup.
 *  - Error messages name variables, never echo their values.
 */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export class ConfigError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`Invalid application configuration:\n - ${problems.join('\n - ')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

type EnvLike = Record<string, unknown>;

const FORBIDDEN_VAR_PATTERN = /(SERVICE_ROLE|SECRET|PRIVATE|OPENAI|ANTHROPIC|API_KEY)/i;

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Decode a JWT payload without verifying it (we only need to *refuse* privileged keys). */
export function decodeJwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const payload: unknown = JSON.parse(atob(padded));
    if (payload && typeof payload === 'object' && 'role' in payload) {
      const role = (payload as { role: unknown }).role;
      return typeof role === 'string' ? role : null;
    }
    return null;
  } catch {
    return null;
  }
}

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function readSupabaseConfig(env: EnvLike): SupabaseConfig {
  const problems: string[] = [];

  // 1. Refuse any browser-exposed variable that looks like a secret, even if unrelated to Supabase.
  for (const name of Object.keys(env)) {
    if (!name.startsWith('VITE_')) continue;
    if (name === 'VITE_SUPABASE_ANON_KEY') continue; // contains "KEY" but is the one permitted public key
    if (FORBIDDEN_VAR_PATTERN.test(name) && str(env[name]) !== '') {
      problems.push(
        `${name} is set. Secrets must never be exposed to the browser: remove it and keep it in server-side secrets.`,
      );
    }
  }

  // 2. URL.
  const url = str(env.VITE_SUPABASE_URL);
  if (!url) {
    problems.push('VITE_SUPABASE_URL is missing.');
  } else {
    try {
      const u = new URL(url);
      const ok = u.protocol === 'https:' || (u.protocol === 'http:' && isLocalHost(u.hostname));
      if (!ok) problems.push('VITE_SUPABASE_URL must use https (http is allowed only for localhost).');
    } catch {
      problems.push('VITE_SUPABASE_URL is not a valid URL.');
    }
  }

  // 3. Key.
  const anonKey = str(env.VITE_SUPABASE_ANON_KEY);
  if (!anonKey) {
    problems.push('VITE_SUPABASE_ANON_KEY is missing.');
  } else if (anonKey.startsWith('sb_secret_')) {
    problems.push('VITE_SUPABASE_ANON_KEY holds a Supabase SECRET key. Use the publishable/anon key only.');
  } else if (anonKey.startsWith('sb_publishable_')) {
    // new-style public key: acceptable
  } else {
    const role = decodeJwtRole(anonKey);
    if (role === 'service_role') {
      problems.push('VITE_SUPABASE_ANON_KEY holds a service_role key. Use the anon/publishable key only.');
    } else if (role !== 'anon') {
      problems.push('VITE_SUPABASE_ANON_KEY is not a recognised Supabase anon/publishable key.');
    }
  }

  if (problems.length > 0) throw new ConfigError(problems);
  return { url, anonKey };
}

export type DataSource = 'supabase' | 'fixtures';

/**
 * Fixture mode lets the UI run with no database for development and tests. It must never be possible in
 * a production build: fixture metadata could contradict the database's rollout status.
 */
export function resolveDataSource(env: EnvLike, isProduction: boolean): DataSource {
  const requested = str(env.VITE_DATA_SOURCE);
  if (requested === '' || requested === 'supabase') return 'supabase';
  if (requested === 'fixtures') {
    if (isProduction) {
      throw new ConfigError(['VITE_DATA_SOURCE=fixtures is not permitted in a production build.']);
    }
    return 'fixtures';
  }
  throw new ConfigError([`VITE_DATA_SOURCE must be "supabase" or "fixtures".`]);
}
