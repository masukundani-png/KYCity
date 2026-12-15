import { useParams } from 'react-router';
import { PageHeading } from '../components/ui/PageHeading';
import { DocumentPage } from '../features/library/DocumentPage';
import { LibrarySearch } from '../features/library/LibrarySearch';
import { useDirectory } from '../features/municipalities/MunicipalityProvider';
import { T, useI18n } from '../i18n/I18nProvider';
import { usePageTitle } from '../lib/usePageTitle';
import { MunicipalityGate } from './MunicipalityGate';

export function BylawsPage() {
  const { t } = useI18n();
  usePageTitle(t('bylaws.title'));
  return (
    <>
      <PageHeading intro={<T k="bylaws.intro" />}>
        <T k="bylaws.title" />
      </PageHeading>
      <MunicipalityGate>{(m) => <LibrarySearch municipality={m} />}</MunicipalityGate>
    </>
  );
}

export function BylawDetailPage() {
  const { slug } = useParams();
  return (
    <MunicipalityGate>
      {(m) => <DocumentPage municipality={m} slug={slug ?? ''} />}
    </MunicipalityGate>
  );
}

export function CategoryPage() {
  const { slug } = useParams();
  const { t } = useI18n();
  const { categories } = useDirectory();
  const category = categories.find((c) => c.slug === slug);
  usePageTitle(category?.name ?? t('category.title'));

  return (
    <MunicipalityGate>
      {(m) =>
        category ? (
          <>
            <PageHeading intro={category.description}>{category.name}</PageHeading>
            <LibrarySearch municipality={m} category={category} />
          </>
        ) : (
          <PageHeading intro={<T k="category.notFound" />}>
            <T k="category.title" />
          </PageHeading>
        )
      }
    </MunicipalityGate>
  );
}
