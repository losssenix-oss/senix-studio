-- SENIX STUDIO — sécurité de l'administration
-- À exécuter dans Supabase > SQL Editor.
--
-- IMPORTANT :
-- 1) Crée TON utilisateur dans Supabase Authentication > Users (Add user).
-- 2) Désactive l'inscription publique dans Authentication > Settings > Signups.
-- 3) Après avoir créé l'utilisateur, copie son UUID depuis Authentication > Users.
-- 4) Remplace le texte ADMIN_UUID_COPIER_ICI dans la requête d'insertion en bas,
--    puis exécute cette requête séparément.
--
-- Ne mets jamais une clé service_role dans le navigateur.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  category text default 'Autre',
  image_url text,
  image_path text,
  project_url text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects enable row level security;

-- Liste d'autorisation privée : seul le compte explicitement ajouté ici est admin.
create table if not exists public.senix_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.senix_admins enable row level security;
revoke all on table public.senix_admins from public, anon, authenticated;

-- Fonction sécurisée utilisée par les politiques RLS.
-- SECURITY DEFINER permet de vérifier la liste privée sans donner accès à cette table.
create or replace function public.is_senix_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.senix_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_senix_admin() from public;
grant execute on function public.is_senix_admin() to anon, authenticated;

-- Retire toutes les politiques existantes sur projects avant de recréer
-- une liste contrôlée. Cela évite qu'une ancienne politique permissive
-- continue d'accorder des droits par combinaison (OR) avec les nouvelles.
do $
declare
  policy_record record;
begin
  for policy_record in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'projects'
  loop
    execute format('drop policy if exists %I on public.projects', policy_record.policyname);
  end loop;
end
$;

-- Droits SQL nécessaires aux opérations soumises ensuite aux règles RLS.
grant select on table public.projects to anon, authenticated;
grant insert, update, delete on table public.projects to authenticated;
drop policy if exists "Public can read published projects" on public.projects;
drop policy if exists "Public can read published projects or admin all" on public.projects;
drop policy if exists "Only SENIX admin can read projects" on public.projects;
drop policy if exists "Only SENIX admin can insert projects" on public.projects;
drop policy if exists "Only SENIX admin can update projects" on public.projects;
drop policy if exists "Only SENIX admin can delete projects" on public.projects;

-- Les visiteurs voient les projets publiés. L'administrateur voit aussi les brouillons.
create policy "Public can read published projects or admin all"
on public.projects for select
to anon, authenticated
using (published = true or (select public.is_senix_admin()));

create policy "Only SENIX admin can insert projects"
on public.projects for insert
to authenticated
with check ((select public.is_senix_admin()));

create policy "Only SENIX admin can update projects"
on public.projects for update
to authenticated
using ((select public.is_senix_admin()))
with check ((select public.is_senix_admin()));

create policy "Only SENIX admin can delete projects"
on public.projects for delete
to authenticated
using ((select public.is_senix_admin()));

-- Stockage des images de projets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-images', 'project-images', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view project images" on storage.objects;
drop policy if exists "Authenticated users can upload project images" on storage.objects;
drop policy if exists "Authenticated users can update project images" on storage.objects;
drop policy if exists "Authenticated users can delete project images" on storage.objects;
drop policy if exists "Only SENIX admin can upload project images" on storage.objects;
drop policy if exists "Only SENIX admin can update project images" on storage.objects;
drop policy if exists "Only SENIX admin can delete project images" on storage.objects;

-- Les images sont publiques en lecture pour apparaître sur le portfolio.
create policy "Public can view project images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'project-images');

-- Seul le compte inscrit dans senix_admins peut gérer les images.
create policy "Only SENIX admin can upload project images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'project-images'
  and (select public.is_senix_admin())
);

create policy "Only SENIX admin can update project images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'project-images'
  and (select public.is_senix_admin())
)
with check (
  bucket_id = 'project-images'
  and (select public.is_senix_admin())
);

create policy "Only SENIX admin can delete project images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'project-images'
  and (select public.is_senix_admin())
);

-- ÉTAPE FINALE (à exécuter après avoir créé ton utilisateur Supabase) :
-- Remplace ADMIN_UUID_COPIER_ICI par TON UUID réel, sans les chevrons.
-- INSERT INTO public.senix_admins (user_id)
-- VALUES ('ADMIN_UUID_COPIER_ICI');
