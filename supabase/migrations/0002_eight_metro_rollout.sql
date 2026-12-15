-- Know Your City — eight-metro directory rollout
-- Apply after 0001_initial_schema.sql.

create type public.metro_rollout_status as enum
  ('coming_soon', 'researching', 'verification', 'live', 'paused');

alter table public.municipalities
  add column rollout_status public.metro_rollout_status
  not null default 'coming_soon';

-- Seed the eight metropolitan municipalities.
-- Only Johannesburg is live for the first operational pilot.
insert into public.municipalities
  (name, slug, municipality_type, province, country_code, official_website_url, is_enabled, rollout_status)
values
  ('City of Johannesburg Metropolitan Municipality', 'city-of-johannesburg', 'metropolitan', 'Gauteng', 'ZA', 'https://www.joburg.org.za/', true, 'live'),
  ('City of Tshwane Metropolitan Municipality', 'city-of-tshwane', 'metropolitan', 'Gauteng', 'ZA', 'https://www.tshwane.gov.za/', false, 'coming_soon'),
  ('City of Ekurhuleni Metropolitan Municipality', 'city-of-ekurhuleni', 'metropolitan', 'Gauteng', 'ZA', 'https://www.ekurhuleni.gov.za/', false, 'coming_soon'),
  ('City of Cape Town Metropolitan Municipality', 'city-of-cape-town', 'metropolitan', 'Western Cape', 'ZA', 'https://www.capetown.gov.za/', false, 'coming_soon'),
  ('eThekwini Metropolitan Municipality', 'ethekwini', 'metropolitan', 'KwaZulu-Natal', 'ZA', 'https://www.durban.gov.za/', false, 'coming_soon'),
  ('Nelson Mandela Bay Metropolitan Municipality', 'nelson-mandela-bay', 'metropolitan', 'Eastern Cape', 'ZA', 'https://www.nelsonmandelabay.gov.za/', false, 'coming_soon'),
  ('Mangaung Metropolitan Municipality', 'mangaung', 'metropolitan', 'Free State', 'ZA', 'https://www.mangaung.co.za/', false, 'coming_soon'),
  ('Buffalo City Metropolitan Municipality', 'buffalo-city', 'metropolitan', 'Eastern Cape', 'ZA', 'https://www.buffalocity.gov.za/', false, 'coming_soon')
on conflict (slug) do update set
  name = excluded.name,
  province = excluded.province,
  official_website_url = excluded.official_website_url;

-- Do not automatically promote existing rows to live on reruns.
-- The initial Johannesburg seed is live only when newly inserted; administrators
-- must explicitly change rollout_status and is_enabled after the verification gates.
