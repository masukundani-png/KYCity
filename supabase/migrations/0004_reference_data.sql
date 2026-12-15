-- Know Your City — 0004: reference data (languages, topic categories)
-- Metadata only. NO legal text, NO bylaw titles, NO claims about what the law says.
-- Idempotent: safe to re-run. Re-running never changes rollout state of any municipality.

-- Pilot interface languages (PRD §8). ui_translation_status records the TRUTH about interface strings:
-- English is the authored source; the other four are machine-drafted and await human review. Update to
-- 'human_reviewed' only when a competent human speaker has signed off (release gate 5).
insert into public.languages (code, name, native_name, is_interface_enabled, ui_translation_status, sort_order) values
  ('en', 'English',   'English',   true, 'source',        1),
  ('zu', 'isiZulu',   'isiZulu',   true, 'machine_draft', 2),
  ('st', 'Sesotho',   'Sesotho',   true, 'machine_draft', 3),
  ('tn', 'Setswana',  'Setswana',  true, 'machine_draft', 4),
  ('af', 'Afrikaans', 'Afrikaans', true, 'machine_draft', 5)
on conflict (code) do update set
  name = excluded.name,
  native_name = excluded.native_name,
  sort_order = excluded.sort_order;
-- (ui_translation_status and is_interface_enabled are deliberately NOT overwritten on re-run.)

-- Initial categories (PRD §7). Navigation labels only — not assertions that a topic is governed by
-- a single bylaw. Descriptions are neutral wayfinding text.
insert into public.categories (slug, name, description, sort_order) values
  ('waste-and-illegal-dumping',          'Waste and illegal dumping',                     'Refuse, waste services and dumping.', 1),
  ('noise-and-environmental-health',     'Noise and environmental health',                'Noise, air quality and environmental health topics.', 2),
  ('roads-traffic-parking-and-transport','Roads, traffic, parking and public transport',  'Roads, parking, traffic and public transport topics.', 3),
  ('animals-and-pet-ownership',          'Animals and pet ownership',                     'Keeping and controlling animals.', 4),
  ('street-and-informal-trading',        'Street and informal trading',                   'Trading in streets and public places.', 5),
  ('property-buildings-and-land-use',    'Property, buildings and land use',              'Property, building and land-use topics.', 6),
  ('public-health-and-nuisances',        'Public health and nuisances',                   'Public health and nuisance topics.', 7),
  ('parks-open-spaces-and-cemeteries',   'Parks, public open spaces and cemeteries',      'Parks, open spaces and cemeteries.', 8),
  ('water-electricity-and-services',     'Water, electricity and municipal services',     'Water, electricity and other municipal services.', 9),
  ('advertising-and-signage',            'Advertising and signage',                       'Outdoor advertising and signs.', 10)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order;
