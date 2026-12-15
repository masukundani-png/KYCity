import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { AppLink } from '../components/AppLink';
import { ExternalLink } from '../components/ExternalLink';
import { MetroStatusBadge } from '../components/MetroStatusBadge';
import { Button, primaryButtonClass } from '../components/ui/buttons';
import { Card } from '../components/ui/Card';
import { useDirectory, useMunicipality } from '../features/municipalities/MunicipalityProvider';
import { isLegalContentLive, shortMunicipalityName } from '../features/municipalities/types';
import { LibraryHighlights } from '../features/library/LibraryHighlights';
import { T, useI18n } from '../i18n/I18nProvider';
import { buildSearch, useAppParams } from '../lib/appParams';
import { usePageTitle } from '../lib/usePageTitle';
import { MunicipalityGate } from './MunicipalityGate';

function SearchBox() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { metroSlug, language } = useAppParams();
  const { categories } = useDirectory();
  const [q, setQ] = useState('');

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const query = q.trim().slice(0, 200);
    void navigate({ pathname: '/bylaws', search: buildSearch(metroSlug, language, { q: query }) });
  };

  return (
    <section aria-labelledby="search-title" className="space-y-3">
      <form role="search" onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label
            id="search-title"
            htmlFor="home-search"
            className="mb-1 block font-semibold text-slate-900"
          >
            {t('home.search.label')}
          </label>
          <input
            id="home-search"
            name="q"
            type="search"
            maxLength={200}
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('home.search.placeholder')}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-base"
          />
        </div>
        <div className="sm:self-end">
          <Button type="submit" className="w-full sm:w-auto">
            {t('home.search.submit')}
          </Button>
        </div>
      </form>
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">
          <T k="home.search.suggested" />
        </p>
        <ul className="flex flex-wrap gap-2">
          {categories.slice(0, 4).map((c) => (
            <li key={c.slug}>
              <AppLink
                to={`/categories/${c.slug}`}
                className="inline-flex min-h-11 items-center rounded-full border border-slate-400 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
              >
                {c.name}
              </AppLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Directory() {
  const { t } = useI18n();
  const { municipalities } = useDirectory();
  const { selected, setMunicipality } = useMunicipality();
  if (municipalities.length === 0) return null;
  // Live first, then alphabetical.
  const sorted = [...municipalities].sort(
    (a, b) =>
      Number(isLegalContentLive(b)) - Number(isLegalContentLive(a)) || a.name.localeCompare(b.name),
  );
  return (
    <section aria-labelledby="directory-title" className="mt-14">
      <h2 id="directory-title" className="text-2xl font-bold text-slate-900">
        <T k="metro.directory.title" />
      </h2>
      <p className="mt-2 max-w-prose text-slate-700">
        <T k="metro.directory.intro" />
      </p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {sorted.map((m) => {
          const isSelected = selected?.slug === m.slug;
          return (
            <Card as="li" key={m.slug} className="flex flex-col gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {shortMunicipalityName(m.name)}
                </h3>
                <p className="text-sm text-slate-700">{m.province}</p>
              </div>
              <MetroStatusBadge status={m.rolloutStatus} />
              <Button
                variant="secondary"
                className="mt-auto"
                aria-pressed={isSelected}
                disabled={isSelected}
                onClick={() => setMunicipality(m.slug)}
              >
                {isSelected ? t('metro.selected') : t('metro.select')}
                <span className="sr-only"> — {shortMunicipalityName(m.name)}</span>
              </Button>
            </Card>
          );
        })}
      </ul>
    </section>
  );
}

export function HomePage() {
  const { t } = useI18n();
  const { selected } = useMunicipality();
  const { categories } = useDirectory();
  const name = selected ? shortMunicipalityName(selected.name) : '';
  usePageTitle(t('nav.home'));

  return (
    <>
      <MunicipalityGate>
        {(m) => (
          <div className="space-y-12">
            <section aria-labelledby="hero-title">
              <h1
                id="hero-title"
                className="max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl"
              >
                <T k="home.hero.title" params={{ municipality: name }} />
              </h1>
              <p className="mt-4 max-w-prose text-lg text-slate-700">
                <T k="home.hero.body" />
              </p>
              <p className="mt-3 max-w-prose rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-950">
                <T k="metro.pilot.note" params={{ municipality: name }} />
              </p>
            </section>

            <SearchBox />

            <section aria-labelledby="cat-title">
              <h2 id="cat-title" className="text-2xl font-bold text-slate-900">
                <T k="home.categories.title" />
              </h2>
              <p className="mt-2 max-w-prose text-slate-700">
                <T k="home.categories.intro" />
              </p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <AppLink
                      to={`/categories/${c.slug}`}
                      className="flex min-h-14 items-center rounded-xl border border-slate-300 bg-white p-4 font-semibold text-slate-900 shadow-sm hover:border-green-700 hover:bg-green-50"
                    >
                      {c.name}
                    </AppLink>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="recent-title">
              <h2 id="recent-title" className="mb-4 text-2xl font-bold text-slate-900">
                <T k="home.recent.title" />
              </h2>
              <LibraryHighlights municipality={m} limit={6} />
            </section>

            <section aria-labelledby="official-title" className="max-w-prose">
              <h2 id="official-title" className="text-2xl font-bold text-slate-900">
                <T k="home.official.title" />
              </h2>
              <p className="mt-2 text-slate-800">
                <T k="home.official.body" params={{ municipality: name }} />
              </p>
              <p className="mt-3">
                <ExternalLink href={m.officialWebsiteUrl}>
                  <T k="home.official.link" params={{ municipality: name }} />
                </ExternalLink>
              </p>
            </section>

            <section aria-labelledby="trust-title" className="max-w-prose">
              <h2 id="trust-title" className="text-2xl font-bold text-slate-900">
                <T k="home.trust.title" />
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-800">
                <li>
                  <T k="home.trust.1" />
                </li>
                <li>
                  <T k="home.trust.2" />
                </li>
                <li>
                  <T k="home.trust.3" />
                </li>
              </ul>
              <p className="mt-4">
                <AppLink to="/about" className={primaryButtonClass}>
                  <T k="home.trust.link" />
                </AppLink>
              </p>
            </section>
          </div>
        )}
      </MunicipalityGate>

      {selected && !isLegalContentLive(selected) && <h1 className="sr-only">{name}</h1>}
      <Directory />
    </>
  );
}
