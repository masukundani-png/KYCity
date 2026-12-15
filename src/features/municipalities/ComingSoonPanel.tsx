import { ExternalLink } from '../../components/ExternalLink';
import { Button } from '../../components/ui/buttons';
import { Card } from '../../components/ui/Card';
import { T, useI18n } from '../../i18n/I18nProvider';
import { useMunicipality } from './MunicipalityProvider';
import { shortMunicipalityName, isLegalContentLive, type Municipality } from './types';
import { MetroStatusBadge } from '../../components/MetroStatusBadge';
import { useDirectory } from './MunicipalityProvider';

/**
 * Shown instead of ANY legal content when the selected municipality is not live. The optional switch is a
 * user action to ANOTHER municipality: the app never answers for one metro with another's law (RULE-02).
 */
export function ComingSoonPanel({ municipality }: { municipality: Municipality }) {
  const { t } = useI18n();
  const { setMunicipality } = useMunicipality();
  const { municipalities } = useDirectory();
  const name = shortMunicipalityName(municipality.name);
  const liveOnes = municipalities.filter(isLegalContentLive);

  return (
    <Card as="section" className="border-sky-300 bg-sky-50">
      <div className="mb-3">
        <MetroStatusBadge status={municipality.rolloutStatus} />
      </div>
      <h2 className="text-2xl font-bold text-slate-900">
        <T k="metro.notLive.title" params={{ municipality: name }} />
      </h2>
      <p className="mt-2 max-w-prose text-slate-800">
        <T k="metro.notLive.body" params={{ municipality: name }} />
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <ExternalLink href={municipality.officialWebsiteUrl}>
          <T k="metro.notLive.official" />
        </ExternalLink>
        {liveOnes.map((m) => (
          <Button key={m.slug} variant="secondary" onClick={() => setMunicipality(m.slug)}>
            {t('metro.notLive.switch', { municipality: shortMunicipalityName(m.name) })}
          </Button>
        ))}
      </div>
    </Card>
  );
}
