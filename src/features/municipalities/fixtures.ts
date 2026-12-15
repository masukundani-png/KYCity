import type { Category, Municipality } from './types';

/**
 * Development/test fixtures ONLY (see VITE_DATA_SOURCE=fixtures). They mirror the seed metadata in
 * supabase/migrations/0002 and 0004 (a test enforces this) and contain NO legal content.
 */
export const FIXTURE_MUNICIPALITIES: readonly Municipality[] = [
  [
    'City of Johannesburg Metropolitan Municipality',
    'city-of-johannesburg',
    'Gauteng',
    'https://www.joburg.org.za/',
    'live',
    true,
  ],
  [
    'City of Tshwane Metropolitan Municipality',
    'city-of-tshwane',
    'Gauteng',
    'https://www.tshwane.gov.za/',
    'coming_soon',
    false,
  ],
  [
    'City of Ekurhuleni Metropolitan Municipality',
    'city-of-ekurhuleni',
    'Gauteng',
    'https://www.ekurhuleni.gov.za/',
    'coming_soon',
    false,
  ],
  [
    'City of Cape Town Metropolitan Municipality',
    'city-of-cape-town',
    'Western Cape',
    'https://www.capetown.gov.za/',
    'coming_soon',
    false,
  ],
  [
    'eThekwini Metropolitan Municipality',
    'ethekwini',
    'KwaZulu-Natal',
    'https://www.durban.gov.za/',
    'coming_soon',
    false,
  ],
  [
    'Nelson Mandela Bay Metropolitan Municipality',
    'nelson-mandela-bay',
    'Eastern Cape',
    'https://www.nelsonmandelabay.gov.za/',
    'coming_soon',
    false,
  ],
  [
    'Mangaung Metropolitan Municipality',
    'mangaung',
    'Free State',
    'https://www.mangaung.co.za/',
    'coming_soon',
    false,
  ],
  [
    'Buffalo City Metropolitan Municipality',
    'buffalo-city',
    'Eastern Cape',
    'https://www.buffalocity.gov.za/',
    'coming_soon',
    false,
  ],
].map(([name, slug, province, url, status, enabled]) => ({
  id: `fixture-${slug as string}`,
  name: name as string,
  slug: slug as string,
  province: province as string,
  officialWebsiteUrl: url as string,
  rolloutStatus: status as Municipality['rolloutStatus'],
  isEnabled: enabled as boolean,
}));

export const FIXTURE_CATEGORIES: readonly Category[] = [
  ['waste-and-illegal-dumping', 'Waste and illegal dumping', 'Refuse, waste services and dumping.'],
  [
    'noise-and-environmental-health',
    'Noise and environmental health',
    'Noise, air quality and environmental health topics.',
  ],
  [
    'roads-traffic-parking-and-transport',
    'Roads, traffic, parking and public transport',
    'Roads, parking, traffic and public transport topics.',
  ],
  ['animals-and-pet-ownership', 'Animals and pet ownership', 'Keeping and controlling animals.'],
  [
    'street-and-informal-trading',
    'Street and informal trading',
    'Trading in streets and public places.',
  ],
  [
    'property-buildings-and-land-use',
    'Property, buildings and land use',
    'Property, building and land-use topics.',
  ],
  [
    'public-health-and-nuisances',
    'Public health and nuisances',
    'Public health and nuisance topics.',
  ],
  [
    'parks-open-spaces-and-cemeteries',
    'Parks, public open spaces and cemeteries',
    'Parks, open spaces and cemeteries.',
  ],
  [
    'water-electricity-and-services',
    'Water, electricity and municipal services',
    'Water, electricity and other municipal services.',
  ],
  ['advertising-and-signage', 'Advertising and signage', 'Outdoor advertising and signs.'],
].map(([slug, name, description], i) => ({
  id: `fixture-cat-${slug as string}`,
  slug: slug as string,
  name: name as string,
  description: description as string,
  sortOrder: i + 1,
}));
