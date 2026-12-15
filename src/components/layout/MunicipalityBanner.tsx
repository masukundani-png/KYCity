import { T, useI18n } from '../../i18n/I18nProvider';
import { useMunicipality } from '../../features/municipalities/MunicipalityProvider';
import { MetroStatusBadge } from '../MetroStatusBadge';
import { Button } from '../ui/buttons';

/**
 * Rendered on EVERY public page (requirement: every page shows the selected municipality).
 * Never substitutes another municipality: an unknown or unloaded state is shown as such.
 */
export function MunicipalityBanner() {
  const { t } = useI18n();
  const { load, selected, unknownSlug, reload } = useMunicipality();

  return (
    <div className="border-b border-slate-300 bg-white" data-testid="municipality-banner">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <p className="text-sm text-slate-700">
          <T k="metro.showing" />
        </p>
        {load.status === 'loading' && (
          <p role="status" className="font-semibold text-slate-900">
            <T k="metro.loading" />
          </p>
        )}
        {load.status === 'error' && (
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-red-900">
              <T k="metro.error.title" />
            </p>
            <Button variant="secondary" onClick={reload}>
              {t('metro.error.retry')}
            </Button>
          </div>
        )}
        {unknownSlug && (
          <p role="alert" className="font-semibold text-red-900">
            <T k="metro.unknown" />
          </p>
        )}
        {selected && (
          <>
            <p className="text-lg font-bold text-slate-900">{selected.name}</p>
            <MetroStatusBadge status={selected.rolloutStatus} />
          </>
        )}
      </div>
    </div>
  );
}
