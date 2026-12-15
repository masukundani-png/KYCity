import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { readSupabaseConfig } from './config';

export type TypedSupabaseClient = SupabaseClient<Database>;

let client: TypedSupabaseClient | undefined;

/**
 * Lazily creates the browser Supabase client. Throws ConfigError (listing variable NAMES only) if the
 * environment is missing or unsafe. The browser only ever holds the public anon key: every protection
 * is enforced by Row Level Security, triggers and constraints in supabase/migrations.
 */
export function getSupabaseClient(env: Record<string, unknown> = import.meta.env): TypedSupabaseClient {
  if (client) return client;
  const { url, anonKey } = readSupabaseConfig(env);
  client = createClient<Database>(url, anonKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  return client;
}

/** Test helper: forget the cached client. */
export function resetSupabaseClientForTests(): void {
  client = undefined;
}
