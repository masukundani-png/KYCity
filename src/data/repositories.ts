import type { Category, Municipality } from '../features/municipalities/types';
import type { LibraryRepository } from '../features/library/types';
import type { CivicRepository } from '../features/civic/types';
import type { AdminRepository } from '../features/admin/types';
import { fixtureLibrary } from './fixtureLibrary';
import { supabaseLibrary } from './supabaseLibrary';
import { fixtureCivic } from './fixtureCivic';
import { supabaseCivic } from './supabaseCivic';
import { createFixtureAdminStore, fixtureAdmin } from './fixtureAdmin';
import { supabaseAdmin } from './supabaseAdmin';
import { resolveDataSource } from '../lib/supabase/config';
import { getSupabaseClient } from '../lib/supabase/client';
import { FIXTURE_CATEGORIES, FIXTURE_MUNICIPALITIES } from '../features/municipalities/fixtures';

export interface DirectoryRepository {
  listMunicipalities(): Promise<Municipality[]>;
  listCategories(): Promise<Category[]>;
}

export interface AssistantRepository {
  countVerifiedDocuments(municipalityId: string): Promise<number>;
  getVerifiedChunksForMunicipality?(municipalityId: string): Promise<
    {
      chunkId: string;
      clauseId: string | null;
      versionId: string;
      instrumentId: string;
      instrumentSlug: string;
      instrumentTitle: string;
      versionLabel: string | null;
      clauseNumber: string | null;
      clauseHeading: string | null;
      content: string;
      pageStart: number | null;
      pageEnd: number | null;
      sourceUrl: string;
      sourceTitle: string;
    }[]
  >;
}

export interface Repositories {
  source: 'supabase' | 'fixtures';
  directory: DirectoryRepository;
  library: LibraryRepository;
  civic: CivicRepository;
  admin: AdminRepository;
  assistant: AssistantRepository;
}

export function fixtureRepositories(): Repositories {
  const store = createFixtureAdminStore();
  return {
    source: 'fixtures',
    directory: {
      listMunicipalities: () => Promise.resolve([...FIXTURE_MUNICIPALITIES]),
      listCategories: () => Promise.resolve([...FIXTURE_CATEGORIES]),
    },
    // Clearly-labelled SAMPLE content (src/data/sampleLibrary.ts); never real law; dev/test only.
    library: fixtureLibrary(store.documents),
    civic: fixtureCivic(store.notices, store.services),
    admin: fixtureAdmin(store),
    assistant: {
      countVerifiedDocuments(municipalityId) {
        const count = store.documents.filter(
          (d) =>
            d.instrument.municipalityId === municipalityId &&
            d.instrument.instrumentType !== 'sample' &&
            d.versions.some((v) => v.version.legalStatus === 'in_force'),
        ).length;
        return Promise.resolve(count);
      },
      getVerifiedChunksForMunicipality(municipalityId) {
        const chunks: NonNullable<
          Awaited<ReturnType<NonNullable<AssistantRepository['getVerifiedChunksForMunicipality']>>>
        > = [];
        for (const d of store.documents) {
          if (
            d.instrument.municipalityId !== municipalityId ||
            d.instrument.instrumentType === 'sample'
          ) {
            continue;
          }
          for (const v of d.versions) {
            if (v.version.legalStatus !== 'in_force' || !v.version.isCurrentCandidate) continue;
            const primarySource = v.sources.find((s) => s.isPrimaryAuthority) ?? v.sources[0];
            if (!primarySource) continue;
            for (const c of v.clauses) {
              chunks.push({
                chunkId: c.id,
                clauseId: c.id,
                versionId: v.version.id,
                instrumentId: d.instrument.id,
                instrumentSlug: d.instrument.slug,
                instrumentTitle: d.instrument.title,
                versionLabel: v.version.label,
                clauseNumber: c.number,
                clauseHeading: c.heading,
                content: c.body,
                pageStart: c.pageStart,
                pageEnd: c.pageEnd,
                sourceUrl: primarySource.url,
                sourceTitle: primarySource.title,
              });
            }
          }
        }
        return Promise.resolve(chunks);
      },
    },
  };
}

function supabaseRepositories(env: Record<string, unknown>): Repositories {
  const db = getSupabaseClient(env);
  return {
    source: 'supabase',
    directory: {
      async listMunicipalities() {
        const { data, error } = await db.from('municipalities').select('*').order('name');
        if (error) throw new Error('Could not load municipalities');
        return data.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          province: r.province,
          officialWebsiteUrl: r.official_website_url,
          rolloutStatus: r.rollout_status,
          isEnabled: r.is_enabled,
        }));
      },
      async listCategories() {
        const { data, error } = await db
          .from('categories')
          .select('*')
          .eq('is_active', true)
          .order('sort_order');
        if (error) throw new Error('Could not load categories');
        return data.map((r) => ({
          id: r.id,
          slug: r.slug,
          name: r.name,
          description: r.description,
          sortOrder: r.sort_order,
        }));
      },
    },
    library: supabaseLibrary(db),
    civic: supabaseCivic(db),
    admin: supabaseAdmin(db),
    assistant: {
      async countVerifiedDocuments(municipalityId) {
        const { count, error } = await db
          .from('legal_instruments')
          .select('id', { count: 'exact', head: true })
          .eq('municipality_id', municipalityId)
          .eq('workflow_status', 'published')
          .eq('legal_status', 'in_force')
          .neq('instrument_type', 'sample');
        if (error) return 0;
        return count ?? 0;
      },
    },
  };
}

/** Builds repositories from the environment. Throws ConfigError on unsafe/missing configuration. */
export function createRepositories(
  env: Record<string, unknown> = import.meta.env,
  isProduction: boolean = import.meta.env.PROD,
): Repositories {
  return resolveDataSource(env, isProduction) === 'fixtures'
    ? fixtureRepositories()
    : supabaseRepositories(env);
}
