-- SENIX STUDIO — schéma initial, permissions et stockage.
-- Crée un seul compte admin manuellement dans Supabase Auth puis ajoute son UUID
-- dans public.senix_admins. Ne place jamais une clé secret/service_role dans le navigateur.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Autre',
  technologies text[] not null default '{}',
  status text not null default 'Terminé' check (status in ('En cours', 'Terminé')),
  delivery_type text not null default 'online' check (delivery_type in ('online', 'download')),
  image_url text,
  image_path text,
  project_url text,
  github_url text,
  download_url text,
  file_path text,
  file_name text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects add column if not exists technologies text[] not null default '{}';
alter table public.projects add column if not exists status text not null default 'Terminé';
alter table public.projects add column if not exists delivery_type text not null default 'online';
alter table public.projects add column if not exists download_url text;
alter table public.projects add column if not exists github_url text;
alter table public.projects add column if not exists file_path text;
alter table public.projects add column if not exists file_name text;
alter table public.projects add column if not exists updated_at timestamptz not null default now();

create table if not exists public.senix_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.senix_admins enable row level security;
revoke all on table public.senix_admins from public, anon, authenticated;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_senix_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (select 1 from public.senix_admins where user_id = (select auth.uid()));
$$;
revoke all on function private.is_senix_admin() from public;
grant execute on function private.is_senix_admin() to anon, authenticated;

create or replace function public.is_senix_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_senix_admin(); $$;
revoke all on function public.is_senix_admin() from public, anon;
grant execute on function public.is_senix_admin() to authenticated;

alter table public.projects enable row level security;
grant select, insert, update, delete on table public.projects to anon, authenticated;

drop policy if exists "SENIX public reads published projects" on public.projects;
drop policy if exists "SENIX admins insert projects" on public.projects;
drop policy if exists "SENIX admins update projects" on public.projects;
drop policy if exists "SENIX admins delete projects" on public.projects;

create policy "SENIX public reads published projects"
on public.projects for select to anon, authenticated
using (published = true or (select private.is_senix_admin()));
create policy "SENIX admins insert projects"
on public.projects for insert to authenticated
with check ((select private.is_senix_admin()));
create policy "SENIX admins update projects"
on public.projects for update to authenticated
using ((select private.is_senix_admin()))
with check ((select private.is_senix_admin()));
create policy "SENIX admins delete projects"
on public.projects for delete to authenticated
using ((select private.is_senix_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-images', 'project-images', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-files', 'project-files', false, 52428800, array[
  'application/pdf','application/zip','image/png','image/jpeg','image/webp','text/plain','text/csv',
  'application/json','text/markdown','text/html','text/css','text/javascript','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "SENIX public reads project images" on storage.objects;
drop policy if exists "SENIX admins upload project images" on storage.objects;
drop policy if exists "SENIX admins update project images" on storage.objects;
drop policy if exists "SENIX admins delete project images" on storage.objects;
drop policy if exists "SENIX published project downloads and admins read files" on storage.objects;
drop policy if exists "SENIX admins upload project files" on storage.objects;
drop policy if exists "SENIX admins update project files" on storage.objects;
drop policy if exists "SENIX admins delete project files" on storage.objects;

create policy "SENIX public reads project images"
on storage.objects for select to anon, authenticated using (bucket_id = 'project-images');
create policy "SENIX admins upload project images"
on storage.objects for insert to authenticated with check (bucket_id = 'project-images' and (select private.is_senix_admin()));
create policy "SENIX admins update project images"
on storage.objects for update to authenticated
using (bucket_id = 'project-images' and (select private.is_senix_admin()))
with check (bucket_id = 'project-images' and (select private.is_senix_admin()));
create policy "SENIX admins delete project images"
on storage.objects for delete to authenticated using (bucket_id = 'project-images' and (select private.is_senix_admin()));

create policy "SENIX published project downloads and admins read files"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'project-files'
  and (
    (select private.is_senix_admin())
    or exists (
      select 1 from public.projects as project
      where project.file_path = storage.objects.name
        and project.delivery_type = 'download'
        and project.published = true
    )
  )
);
create policy "SENIX admins upload project files"
on storage.objects for insert to authenticated with check (bucket_id = 'project-files' and (select private.is_senix_admin()));
create policy "SENIX admins update project files"
on storage.objects for update to authenticated
using (bucket_id = 'project-files' and (select private.is_senix_admin()))
with check (bucket_id = 'project-files' and (select private.is_senix_admin()));
create policy "SENIX admins delete project files"
on storage.objects for delete to authenticated using (bucket_id = 'project-files' and (select private.is_senix_admin()));

create index if not exists projects_published_created_at_idx on public.projects (published, created_at desc);
create index if not exists projects_file_path_idx on public.projects (file_path) where file_path is not null;

create or replace function private.set_project_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists set_projects_updated_at on public.projects;
create trigger set_projects_updated_at before update on public.projects
for each row execute function private.set_project_updated_at();
