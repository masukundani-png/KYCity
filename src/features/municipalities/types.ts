import type { RolloutStatus } from '../../lib/supabase/database.types';

export interface Municipality {
  id: string;
  name: string;
  slug: string;
  province: string;
  officialWebsiteUrl: string | null;
  rolloutStatus: RolloutStatus;
  isEnabled: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
}

/** The slug used when the address carries no `metro` parameter: the pilot municipality. */
export const DEFAULT_METRO_SLUG = 'city-of-johannesburg';

/**
 * The ONLY test that decides whether legal content may be shown for a municipality. It mirrors the
 * database rule (public.version_is_public requires is_enabled AND rollout_status = 'live'); the database
 * remains the authority, this guard prevents the UI from ever rendering a library for a non-live metro.
 */
export function isLegalContentLive(m: Pick<Municipality, 'rolloutStatus' | 'isEnabled'>): boolean {
  return m.rolloutStatus === 'live' && m.isEnabled;
}

/** "City of Johannesburg Metropolitan Municipality" -> "City of Johannesburg". Display only. */
export function shortMunicipalityName(name: string): string {
  return name.replace(/\s+Metropolitan Municipality$/i, '');
}
