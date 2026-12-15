import type { ReactNode } from 'react';
import { ComingSoonPanel } from '../features/municipalities/ComingSoonPanel';
import { useMunicipality } from '../features/municipalities/MunicipalityProvider';
import { isLegalContentLive, type Municipality } from '../features/municipalities/types';
import { T } from '../i18n/I18nProvider';
import { Button } from '../components/ui/buttons';
import { useI18n } from '../i18n/I18nProvider';

/**
 * Wraps municipality-specific page bodies. Renders children ONLY for a loaded, live municipality; for
 * every other state it renders an honest status and never any legal content.
 */
export function MunicipalityGate({ children }: { children: (m: Municipality) => ReactNode }) {
  const { t } = useI18n();
  const { load, selected, unknownSlug, reload } = useMunicipality();

  if (load.status === 'loading')
    return (
      <p role="status">
        <T k="metro.loading" />
      </p>
    );
  if (load.status === 'error')
    return (
      <div role="alert" className="max-w-prose space-y-3">
        <p className="text-lg font-semibold text-red-900">
          <T k="metro.error.title" />
        </p>
        <p>
          <T k="metro.error.body" />
        </p>
        <Button onClick={reload}>{t('metro.error.retry')}</Button>
      </div>
    );
  if (unknownSlug || !selected)
    return (
      <p role="alert">
        <T k="metro.unknown" />
      </p>
    );
  if (!isLegalContentLive(selected)) return <ComingSoonPanel municipality={selected} />;
  return <>{children(selected)}</>;
}
