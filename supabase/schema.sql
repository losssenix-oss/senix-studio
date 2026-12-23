-- SENIX STUDIO — schéma et sécurité. Désactive les inscriptions publiques.
-- Ajoute l'UUID du compte administrateur à public.senix_admins.
-- Ne mets jamais une clé service_role dans le navigateur.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(), title text not null, description text default '',
  category text default 'Autre', technologies text[] not null default '{}', status text not null default 'Terminé',
  delivery_type text not null default 'online', image_url text, image_path text, project_url text,
  download_url text, file_path text, file_name text, published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.projects add column if not exists technologies text[] not null default '{}';
alter table public.projects add column if not exists status text not null default 'Terminé';
alter table public.projects add column if not exists delivery_type text not null default 'online';
alter table public.projects add column if not exists download_url text;
alter table public.projects add column if not exists file_path text;
alter table public.projects add column if not exists file_name text;
alter table public.projects add column if not exists updated_at timestamptz not null default now();
alter table public.projects drop constraint if exists projects_delivery_type_check;
alter table public.projects add constraint projects_delivery_type_check check (delivery_type in ('online','download'));
alter table public.projects enable row level security;
create table if not exists public.senix_admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table public.senix_admins enable row level security;
revoke all on table public.senix_admins from public, anon, authenticated;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
create or replace function private.is_senix_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.senix_admins where user_id = (select auth.uid())); $$;
revoke all on function private.is_senix_admin() from public;
grant execute on function private.is_senix_admin() to anon, authenticated;
create or replace function public.is_senix_admin() returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_senix_admin(); $$;
revoke all on function public.is_senix_admin() from public, anon;
grant execute on function public.is_senix_admin() to authenticated;
grant select on table public.projects to anon, authenticated;
grant insert, update, delete on table public.projects to authenticated;
drop policy if exists "Public can read published projects or admin all" on public.projects;
create policy "Public can read published projects or admin all" on public.projects for select to anon, authenticated using (published = true or (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can insert projects" on public.projects;
create policy "Only SENIX admin can insert projects" on public.projects for insert to authenticated with check ((select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can update projects" on public.projects;
create policy "Only SENIX admin can update projects" on public.projects for update to authenticated using ((select private.is_senix_admin())) with check ((select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can delete projects" on public.projects;
create policy "Only SENIX admin can delete projects" on public.projects for delete to authenticated using ((select private.is_senix_admin()));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('project-images','project-images',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('project-files','project-files',true,52428800,null)
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can view project images" on storage.objects;
create policy "Public can view project images" on storage.objects for select to anon, authenticated using (bucket_id='project-images');
drop policy if exists "Only SENIX admin can upload project images" on storage.objects;
create policy "Only SENIX admin can upload project images" on storage.objects for insert to authenticated with check (bucket_id='project-images' and (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can update project images" on storage.objects;
create policy "Only SENIX admin can update project images" on storage.objects for update to authenticated using (bucket_id='project-images' and (select private.is_senix_admin())) with check (bucket_id='project-images' and (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can delete project images" on storage.objects;
create policy "Only SENIX admin can delete project images" on storage.objects for delete to authenticated using (bucket_id='project-images' and (select private.is_senix_admin()));
drop policy if exists "Public can download project files" on storage.objects;
-- Le bucket public autorise déjà le téléchargement direct des objets. Ne pas accorder SELECT sur tous les objets : cela permettrait aussi leur listage.
drop policy if exists "Only SENIX admin can upload project files" on storage.objects;
create policy "Only SENIX admin can upload project files" on storage.objects for insert to authenticated with check (bucket_id='project-files' and (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can update project files" on storage.objects;
create policy "Only SENIX admin can update project files" on storage.objects for update to authenticated using (bucket_id='project-files' and (select private.is_senix_admin())) with check (bucket_id='project-files' and (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can delete project files" on storage.objects;
create policy "Only SENIX admin can delete project files" on storage.objects for delete to authenticated using (bucket_id='project-files' and (select private.is_senix_admin()));
-- Après création du compte : INSERT INTO public.senix_admins (user_id) VALUES ('UUID_ADMIN_REEL');
