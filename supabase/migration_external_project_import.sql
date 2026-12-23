-- SENIX STUDIO — prise en charge des projets externes intégrables (Canva).
-- Migration additive : conserve les données existantes.
begin;
alter table public.projects add column if not exists embed_url text;
comment on column public.projects.embed_url is 'URL d’intégration validée (Canva uniquement dans la version actuelle).';
commit;
