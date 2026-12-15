import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIXTURE_CATEGORIES, FIXTURE_MUNICIPALITIES } from './features/municipalities/fixtures';
import { LANGUAGES } from './i18n/languages';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('frontend constants stay in step with database seed metadata', () => {
  const sql0002 = read('supabase/migrations/0002_eight_metro_rollout.sql');
  const sql0004 = read('supabase/migrations/0004_reference_data.sql');

  it('municipality fixtures match the 0002 seed (slug, province, status, enabled)', () => {
    const rows = [
      ...sql0002.matchAll(
        /\('([^']+)', '([^']+)', 'metropolitan', '([^']+)', 'ZA', '([^']+)', (true|false), '([a-z_]+)'\)/g,
      ),
    ];
    expect(rows).toHaveLength(8);
    for (const [, name, slug, province, url, enabled, status] of rows) {
      const f = FIXTURE_MUNICIPALITIES.find((m) => m.slug === slug);
      expect(f, `fixture for ${slug}`).toBeDefined();
      expect(f).toMatchObject({
        name,
        province,
        officialWebsiteUrl: url,
        isEnabled: enabled === 'true',
        rolloutStatus: status,
      });
    }
  });

  it('only Johannesburg is live; the other seven are coming_soon and disabled', () => {
    const live = FIXTURE_MUNICIPALITIES.filter((m) => m.rolloutStatus === 'live');
    expect(live.map((m) => m.slug)).toEqual(['city-of-johannesburg']);
    expect(
      FIXTURE_MUNICIPALITIES.filter((m) => m.rolloutStatus === 'coming_soon' && !m.isEnabled),
    ).toHaveLength(7);
  });

  it('municipality seed in the CSV agrees with the SQL (slug, status)', () => {
    const csv = read('docs/eight_metro_seed.csv').trim().split('\n').slice(1);
    expect(csv).toHaveLength(8);
    for (const line of csv) {
      const cols = line.split(',');
      const f = FIXTURE_MUNICIPALITIES.find((m) => m.slug === cols[1]);
      expect(f?.rolloutStatus).toBe(cols[4]);
      expect(f?.province.toLowerCase()).toBe((cols[2] ?? '').toLowerCase());
    }
  });

  it('languages match 0004 (codes, order, status)', () => {
    const rows = [
      ...sql0004.matchAll(/\('([a-z]{2})', '([^']+)',\s+'([^']+)',\s+true, '([a-z_]+)',\s+(\d)\)/g),
    ];
    expect(rows.map((r) => r[1])).toEqual(LANGUAGES.map((l) => l.code));
    for (const [, code, name, nativeName, status] of rows) {
      expect(LANGUAGES.find((l) => l.code === code)).toMatchObject({
        name,
        nativeName,
        uiStatus: status,
      });
    }
  });

  it('categories match 0004 (slug, name, order)', () => {
    const rows = [
      ...sql0004.matchAll(/\('([a-z-]+)',\s*'([^']+)',\s*'([^']+)',\s*(\d+)\)/g),
    ].filter((r) => FIXTURE_CATEGORIES.some((c) => c.slug === r[1]) || Number(r[4]) <= 10);
    expect(rows).toHaveLength(10);
    for (const [, slug, name, , order] of rows) {
      expect(FIXTURE_CATEGORIES.find((c) => c.slug === slug)).toMatchObject({
        name,
        sortOrder: Number(order),
      });
    }
  });

  it('no seed file contains legal text markers (seed is metadata only)', () => {
    for (const sql of [sql0002, sql0004]) {
      expect(sql).not.toMatch(
        /insert into public\.(legal_|translations|notices|service_directory)/i,
      );
    }
  });
});
