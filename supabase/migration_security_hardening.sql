-- SENIX STUDIO — durcissement de la sécurité et fiabilisation du stockage.
-- À appliquer une seule fois sur le projet Supabase existant.
-- Les objets de project-files deviennent privés : les visiteurs reçoivent
-- une URL signée de courte durée uniquement pour un fichier lié à un projet publié.
begin;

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
alter table public.senix_admins enable row level security;
revoke all on table public.senix_admins from public, anon, authenticated;
grant select, insert, update, delete on table public.projects to anon, authenticated;

-- Élimine les anciennes politiques de projects pour éviter qu'une règle
-- permissive oubliée s'ajoute aux nouvelles avec un OR implicite.
do $$
declare item record;
begin
  for item in select policyname from pg_policies
    where schemaname = 'public' and tablename = 'projects'
  loop
    execute format('drop policy %I on public.projects', item.policyname);
  end loop;
end
$$;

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

-- Le bucket de fichiers devient privé. Les fichiers existants ne sont pas supprimés.
update storage.buckets
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array[
      'application/pdf','application/zip','image/png','image/jpeg','image/webp',
      'text/plain','text/csv','application/json','text/markdown','text/html',
      'text/css','text/javascript','application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
where id = 'project-files';

-- Récupère le chemin des anciennes URL publiques si file_path est manquant.
update public.projects
set file_path = substring(download_url from '/storage/v1/object/public/project-files/(.*)$')
where delivery_type = 'download'
  and file_path is null
  and download_url like '%/storage/v1/object/public/project-files/%';

-- Nettoie uniquement les politiques de Storage qui concernent les buckets SENIX.
do $$
declare item record;
begin
  for item in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (
        coalesce(qual, '') ilike '%project-files%'
        or coalesce(with_check, '') ilike '%project-files%'
        or coalesce(qual, '') ilike '%project-images%'
        or coalesce(with_check, '') ilike '%project-images%'
      )
  loop
    execute format('drop policy %I on storage.objects', item.policyname);
  end loop;
end
$$;

create policy "SENIX public reads project images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'project-images');
create policy "SENIX admins upload project images"
on storage.objects for insert to authenticated
with check (bucket_id = 'project-images' and (select private.is_senix_admin()));
create policy "SENIX admins update project images"
on storage.objects for update to authenticated
using (bucket_id = 'project-images' and (select private.is_senix_admin()))
with check (bucket_id = 'project-images' and (select private.is_senix_admin()));
create policy "SENIX admins delete project images"
on storage.objects for delete to authenticated
using (bucket_id = 'project-images' and (select private.is_senix_admin()));

-- SELECT est requis pour créer une URL signée. La politique limite ce droit
-- aux fichiers liés à un projet publié, ou à l'administrateur.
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
on storage.objects for insert to authenticated
with check (bucket_id = 'project-files' and (select private.is_senix_admin()));
create policy "SENIX admins update project files"
on storage.objects for update to authenticated
using (bucket_id = 'project-files' and (select private.is_senix_admin()))
with check (bucket_id = 'project-files' and (select private.is_senix_admin()));
create policy "SENIX admins delete project files"
on storage.objects for delete to authenticated
using (bucket_id = 'project-files' and (select private.is_senix_admin()));

create index if not exists projects_published_created_at_idx
on public.projects (published, created_at desc);
create index if not exists projects_file_path_idx
on public.projects (file_path) where file_path is not null;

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

commit;
