import { useId } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useMunicipality } from '../../features/municipalities/MunicipalityProvider';
import { metroStatusLabelKey } from '../MetroStatusBadge';
import { selectClass } from './LanguageSelector';

/** All eight metros are always selectable; status is part of each option's text. */
export function MunicipalitySelector() {
  const { t } = useI18n();
  const { load, selected, unknownSlug, setMunicipality } = useMunicipality();
  const id = useId();
  const municipalities = load.status === 'ready' ? load.municipalities : [];
  const value = selected?.slug ?? '';

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-200">
        {t('metro.label')}
      </label>
      <select
        id={id}
        className={selectClass}
        value={value}
        disabled={load.status !== 'ready'}
        onChange={(e) => setMunicipality(e.target.value)}
      >
        {(load.status !== 'ready' || unknownSlug) && <option value="">—</option>}
        {municipalities.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.name} — {t(metroStatusLabelKey(m.rolloutStatus))}
          </option>
        ))}
      </select>
    </div>
  );
}
