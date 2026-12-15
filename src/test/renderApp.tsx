import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../App';
import { AppProviders } from '../AppProviders';
import type { Repositories } from '../data/repositories';
import { fixtureLibrary } from '../data/fixtureLibrary';
import { fixtureCivic } from '../data/fixtureCivic';
import { createFixtureAdminStore, fixtureAdmin } from '../data/fixtureAdmin';
import type { SampleDocument } from '../data/sampleLibrary';
import type { NoticeRecord, ServiceRecord } from '../features/civic/types';
import type { LibraryRepository } from '../features/library/types';
import { FIXTURE_CATEGORIES, FIXTURE_MUNICIPALITIES } from '../features/municipalities/fixtures';
import { vi } from 'vitest';

/**
 * Test repositories. By default the library, notices and services are EMPTY (no documents of any kind).
 * Tests that need records pass explicitly labelled test data via `overrides`.
 */
export function makeRepositories(overrides?: {
  documents?: readonly SampleDocument[];
  notices?: readonly NoticeRecord[];
  services?: readonly ServiceRecord[];
  directoryFails?: boolean;
  libraryFails?: boolean;
  civicFails?: boolean;
}) {
  const docs = overrides?.documents ?? [];
  const notices = overrides?.notices ?? [];
  const services = overrides?.services ?? [];
  const store = createFixtureAdminStore(docs, notices, services);
  const inner = fixtureLibrary(store.documents);
  const innerCivic = fixtureCivic(store.notices, store.services);
  const fail = () => Promise.reject(new Error('boom'));
  const search = vi.fn<LibraryRepository['search']>((q) =>
    overrides?.libraryFails ? fail() : inner.search(q),
  );
  const getInstrument = vi.fn<LibraryRepository['getInstrument']>((m, s) =>
    overrides?.libraryFails ? fail() : inner.getInstrument(m, s),
  );
  const getVersionDetail = vi.fn<LibraryRepository['getVersionDetail']>((v) =>
    overrides?.libraryFails ? fail() : inner.getVersionDetail(v),
  );
  const listNotices = vi.fn((m: string) =>
    overrides?.civicFails ? fail() : innerCivic.listNotices(m),
  );
  const listServices = vi.fn((m: string) =>
    overrides?.civicFails ? fail() : innerCivic.listServices(m),
  );
  const repositories: Repositories = {
    source: 'fixtures',
    directory: {
      listMunicipalities: () =>
        overrides?.directoryFails
          ? Promise.reject(new Error('down'))
          : Promise.resolve([...FIXTURE_MUNICIPALITIES]),
      listCategories: () => Promise.resolve([...FIXTURE_CATEGORIES]),
    },
    library: { search, getInstrument, getVersionDetail },
    civic: { listNotices, listServices },
    admin: fixtureAdmin(store),
    assistant: {
      countVerifiedDocuments: (municipalityId) =>
        Promise.resolve(
          store.documents.filter(
            (d) =>
              d.instrument.municipalityId === municipalityId &&
              d.instrument.instrumentType !== 'sample' &&
              d.versions.some((v) => v.version.legalStatus === 'in_force'),
          ).length,
        ),
    },
  };
  return Object.assign(repositories, {
    search,
    getInstrument,
    getVersionDetail,
    listNotices,
    listServices,
  });
}

export function renderApp<R extends Repositories = ReturnType<typeof makeRepositories>>(
  route = '/',
  repositories: R = makeRepositories() as unknown as R,
) {
  const utils = render(
    <MemoryRouter initialEntries={[route]}>
      <AppProviders repositories={repositories}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
  return { ...utils, repositories };
}
