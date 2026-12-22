-- SENIX STUDIO — sécurité de l'administration
-- Crée les tables, les règles RLS et le bucket d'images.
-- Crée manuellement le compte administrateur dans Authentication > Users,
-- désactive les inscriptions publiques, puis ajoute son UUID à senix_admins.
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

create table if not exists public.senix_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.senix_admins enable row level security;
revoke all on table public.senix_admins from public, anon, authenticated;

-- Fonction interne : seul le serveur de politiques RLS l'utilise pour vérifier l'UUID connecté.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_senix_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.senix_admins
    where user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_senix_admin() from public;
grant execute on function private.is_senix_admin() to anon, authenticated;

-- Fonction de vérification utilisée par l'interface d'administration.
-- SECURITY INVOKER : elle ne possède pas de privilèges supplémentaires.
create or replace function public.is_senix_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_senix_admin();
$$;
revoke all on function public.is_senix_admin() from public, anon;
grant execute on function public.is_senix_admin() to authenticated;

grant select on table public.projects to anon, authenticated;
grant insert, update, delete on table public.projects to authenticated;

create policy "Public can read published projects or admin all"
on public.projects for select
to anon, authenticated
using (published = true or (select private.is_senix_admin()));

create policy "Only SENIX admin can insert projects"
on public.projects for insert
to authenticated
with check ((select private.is_senix_admin()));

create policy "Only SENIX admin can update projects"
on public.projects for update
to authenticated
using ((select private.is_senix_admin()))
with check ((select private.is_senix_admin()));

create policy "Only SENIX admin can delete projects"
on public.projects for delete
to authenticated
using ((select private.is_senix_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-images', 'project-images', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can view project images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'project-images');

create policy "Only SENIX admin can upload project images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'project-images' and (select private.is_senix_admin()));

create policy "Only SENIX admin can update project images"
on storage.objects for update
to authenticated
using (bucket_id = 'project-images' and (select private.is_senix_admin()))
with check (bucket_id = 'project-images' and (select private.is_senix_admin()));

create policy "Only SENIX admin can delete project images"
on storage.objects for delete
to authenticated
using (bucket_id = 'project-images' and (select private.is_senix_admin()));

-- Après création du compte : INSERT INTO public.senix_admins (user_id) VALUES ('UUID_ADMIN_REEL');
