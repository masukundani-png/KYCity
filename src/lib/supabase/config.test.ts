import { describe, expect, it } from 'vitest';
import { ConfigError, decodeJwtRole, readSupabaseConfig, resolveDataSource } from './config';

const jwt = (role: string) =>
  `${btoa(JSON.stringify({ alg: 'HS256' }))}.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.sig`;

const GOOD = { VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: jwt('anon') };

function problemsOf(env: Record<string, unknown>): string[] {
  try {
    readSupabaseConfig(env);
  } catch (e) {
    if (e instanceof ConfigError) return [...e.problems];
    throw e;
  }
  return [];
}

describe('readSupabaseConfig (strict)', () => {
  it('accepts a valid URL and anon JWT', () => {
    expect(readSupabaseConfig(GOOD)).toEqual({ url: GOOD.VITE_SUPABASE_URL, anonKey: GOOD.VITE_SUPABASE_ANON_KEY });
  });
  it('accepts a publishable key', () => {
    expect(() => readSupabaseConfig({ ...GOOD, VITE_SUPABASE_ANON_KEY: 'sb_publishable_abc' })).not.toThrow();
  });
  it('throws when both variables are missing, naming them', () => {
    const p = problemsOf({});
    expect(p.join(' ')).toContain('VITE_SUPABASE_URL is missing');
    expect(p.join(' ')).toContain('VITE_SUPABASE_ANON_KEY is missing');
  });
  it('treats empty/whitespace values as missing', () => {
    expect(problemsOf({ VITE_SUPABASE_URL: '  ', VITE_SUPABASE_ANON_KEY: '' })).toHaveLength(2);
  });
  it('rejects a service_role JWT as the browser key', () => {
    const key = jwt('service_role');
    const p = problemsOf({ ...GOOD, VITE_SUPABASE_ANON_KEY: key });
    expect(p.join(' ')).toMatch(/service_role/);
    expect(p.join(' ')).not.toContain(key); // never echoes the value
  });
  it('rejects a Supabase secret key', () => {
    expect(problemsOf({ ...GOOD, VITE_SUPABASE_ANON_KEY: 'sb_secret_xyz' }).join(' ')).toMatch(/SECRET/);
  });
  it('rejects an unrecognisable key', () => {
    expect(problemsOf({ ...GOOD, VITE_SUPABASE_ANON_KEY: 'hello' }).join(' ')).toMatch(/not a recognised/);
  });
  it('rejects non-https remote URLs but allows http on localhost', () => {
    expect(problemsOf({ ...GOOD, VITE_SUPABASE_URL: 'http://abc.supabase.co' }).join(' ')).toMatch(/https/);
    expect(problemsOf({ ...GOOD, VITE_SUPABASE_URL: 'http://127.0.0.1:54321' })).toEqual([]);
    expect(problemsOf({ ...GOOD, VITE_SUPABASE_URL: 'not a url' }).join(' ')).toMatch(/not a valid URL/);
  });
  it.each(['VITE_SUPABASE_SERVICE_ROLE_KEY', 'VITE_OPENAI_API_KEY', 'VITE_ANTHROPIC_API_KEY', 'VITE_APP_SECRET'])(
    'refuses a browser-exposed secret-looking variable: %s',
    (name) => {
      const p = problemsOf({ ...GOOD, [name]: 'x' });
      expect(p.join(' ')).toContain(name);
    },
  );
  it('ignores non-VITE variables (never bundled)', () => {
    expect(problemsOf({ ...GOOD, SUPABASE_SERVICE_ROLE_KEY: 'x' })).toEqual([]);
  });
});

describe('decodeJwtRole', () => {
  it('returns null for malformed tokens', () => {
    expect(decodeJwtRole('a.b')).toBeNull();
    expect(decodeJwtRole('a.!!!.c')).toBeNull();
  });
  it('reads the role claim', () => expect(decodeJwtRole(jwt('anon'))).toBe('anon'));
});

describe('resolveDataSource', () => {
  it('defaults to supabase', () => expect(resolveDataSource({}, true)).toBe('supabase'));
  it('allows fixtures outside production', () =>
    expect(resolveDataSource({ VITE_DATA_SOURCE: 'fixtures' }, false)).toBe('fixtures'));
  it('forbids fixtures in a production build', () =>
    expect(() => resolveDataSource({ VITE_DATA_SOURCE: 'fixtures' }, true)).toThrow(ConfigError));
  it('rejects unknown values', () =>
    expect(() => resolveDataSource({ VITE_DATA_SOURCE: 'mock' }, false)).toThrow(ConfigError));
});
