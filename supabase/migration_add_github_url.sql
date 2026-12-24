-- SENIX STUDIO — ajoute un lien de dépôt GitHub facultatif à chaque projet.
-- À exécuter une seule fois dans Supabase → SQL Editor sur une installation existante.
alter table public.projects
  add column if not exists github_url text;
