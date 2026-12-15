import type { ReactNode } from 'react';
import { RepositoriesProvider } from './data/RepositoriesProvider';
import type { Repositories } from './data/repositories';
import { MunicipalityProvider } from './features/municipalities/MunicipalityProvider';
import { I18nProvider } from './i18n/I18nProvider';

/** Must be rendered inside a Router (language and municipality come from the address). */
export function AppProviders({
  repositories,
  children,
}: {
  repositories: Repositories;
  children: ReactNode;
}) {
  return (
    <RepositoriesProvider repositories={repositories}>
      <I18nProvider>
        <MunicipalityProvider>{children}</MunicipalityProvider>
      </I18nProvider>
    </RepositoriesProvider>
  );
}
