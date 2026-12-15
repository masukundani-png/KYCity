import { useEffect } from 'react';
import { useMunicipality } from '../features/municipalities/MunicipalityProvider';
import { shortMunicipalityName } from '../features/municipalities/types';

/** Sets a unique, descriptive document title that includes the selected municipality (WCAG 2.4.2). */
export function usePageTitle(title: string): void {
  const { selected } = useMunicipality();
  const place = selected ? shortMunicipalityName(selected.name) : null;
  useEffect(() => {
    document.title = [title, place, 'Know Your City'].filter(Boolean).join(' · ');
  }, [title, place]);
}
