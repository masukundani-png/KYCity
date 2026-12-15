import { useCallback, useState } from 'react';
import { ExternalLink, isSafeHttpsUrl } from '../components/ExternalLink';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeading } from '../components/ui/PageHeading';
import { useRepositories } from '../data/RepositoriesProvider';
import type { ServiceRecord } from '../features/civic/types';
import { T, useI18n } from '../i18n/I18nProvider';
import { useLoad } from '../lib/useLoad';
import { usePageTitle } from '../lib/usePageTitle';
import { MunicipalityGate } from './MunicipalityGate';

function ServiceCard({ service }: { service: ServiceRecord }) {
  const { t } = useI18n();
  return (
    <Card as="li" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
          {service.category}
        </span>
        <Badge
          tone={service.isThirdParty ? 'warning' : 'success'}
          glyph={service.isThirdParty ? '▲' : '✓'}
        >
          {service.isThirdParty ? t('services.badge.thirdParty') : t('services.badge.official')}
        </Badge>
      </div>
      <h3 className="text-lg font-bold text-slate-900">{service.name}</h3>
      {service.description ? <p className="text-sm text-slate-800">{service.description}</p> : null}
      <dl className="space-y-1 text-sm text-slate-800">
        {service.phone ? (
          <div>
            <dt className="inline font-semibold">Phone: </dt>
            <dd className="inline">{service.phone}</dd>
          </div>
        ) : null}
        {service.email ? (
          <div>
            <dt className="inline font-semibold">Email: </dt>
            <dd className="inline">{service.email}</dd>
          </div>
        ) : null}
        {service.address ? (
          <div>
            <dt className="inline font-semibold">Address: </dt>
            <dd className="inline">{service.address}</dd>
          </div>
        ) : null}
      </dl>
      {isSafeHttpsUrl(service.officialUrl) ? (
        <p className="pt-1 text-sm">
          <ExternalLink href={service.officialUrl}>Official website</ExternalLink>
        </p>
      ) : null}
    </Card>
  );
}

function ServicesDirectory({ municipalityId }: { municipalityId: string }) {
  const { t } = useI18n();
  const { civic } = useRepositories();
  const [filterText, setFilterText] = useState('');

  const loadServices = useCallback(
    () => civic.listServices(municipalityId),
    [civic, municipalityId],
  );
  const state = useLoad(`services:${municipalityId}`, loadServices);

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-slate-700">
        <T k="lib.results.loading" />
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
        <T k="services.loadError" />
      </div>
    );
  }

  const needle = filterText.trim().toLowerCase();
  const filtered = state.data.filter(
    (s) =>
      needle === '' ||
      s.name.toLowerCase().includes(needle) ||
      s.category.toLowerCase().includes(needle) ||
      (s.description ?? '').toLowerCase().includes(needle),
  );
  const official = filtered.filter((s) => !s.isThirdParty);
  const thirdParty = filtered.filter((s) => s.isThirdParty);

  return (
    <div className="space-y-8">
      <div
        role="note"
        className="max-w-prose rounded-xl border border-slate-300 bg-slate-100 p-4 text-sm font-medium text-slate-900"
      >
        <T k="services.notice.noReports" />
      </div>

      {state.data.length > 0 ? (
        <div className="max-w-md">
          <label
            htmlFor="services-filter"
            className="mb-1 block text-sm font-semibold text-slate-900"
          >
            {t('services.filter.label')}
          </label>
          <input
            id="services-filter"
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={t('services.filter.placeholder')}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          />
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState>
          <T k="section.pending" />
        </EmptyState>
      ) : (
        <>
          {official.length > 0 ? (
            <section aria-labelledby="services-official-title" className="space-y-4">
              <h2 id="services-official-title" className="text-2xl font-bold text-slate-900">
                <T k="services.group.official" />
              </h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {official.map((s) => (
                  <ServiceCard key={s.id} service={s} />
                ))}
              </ul>
            </section>
          ) : null}

          {thirdParty.length > 0 ? (
            <section aria-labelledby="services-thirdparty-title" className="space-y-4">
              <h2 id="services-thirdparty-title" className="text-2xl font-bold text-slate-900">
                <T k="services.group.thirdParty" />
              </h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {thirdParty.map((s) => (
                  <ServiceCard key={s.id} service={s} />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

export function ServicesPage() {
  const { t } = useI18n();
  usePageTitle(t('services.title'));
  return (
    <>
      <PageHeading intro={<T k="services.intro" />}>
        <T k="services.title" />
      </PageHeading>
      <MunicipalityGate>{(m) => <ServicesDirectory municipalityId={m.id} />}</MunicipalityGate>
    </>
  );
}
