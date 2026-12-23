-- SENIX STUDIO : migration projets en ligne / fichiers téléchargeables.
-- À exécuter dans Supabase > SQL Editor. Les projets existants sont conservés.
alter table public.projects add column if not exists technologies text[] not null default '{}';
alter table public.projects add column if not exists status text not null default 'Terminé';
alter table public.projects add column if not exists delivery_type text not null default 'online';
alter table public.projects add column if not exists download_url text;
alter table public.projects add column if not exists file_path text;
alter table public.projects add column if not exists file_name text;
alter table public.projects add column if not exists updated_at timestamptz not null default now();
alter table public.projects drop constraint if exists projects_delivery_type_check;
alter table public.projects add constraint projects_delivery_type_check check (delivery_type in ('online','download'));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('project-files','project-files',true,52428800,null)
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can download project files" on storage.objects;
create policy "Public can download project files" on storage.objects for select to anon,authenticated using (bucket_id='project-files');
drop policy if exists "Only SENIX admin can upload project files" on storage.objects;
create policy "Only SENIX admin can upload project files" on storage.objects for insert to authenticated with check (bucket_id='project-files' and (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can update project files" on storage.objects;
create policy "Only SENIX admin can update project files" on storage.objects for update to authenticated using (bucket_id='project-files' and (select private.is_senix_admin())) with check (bucket_id='project-files' and (select private.is_senix_admin()));
drop policy if exists "Only SENIX admin can delete project files" on storage.objects;
create policy "Only SENIX admin can delete project files" on storage.objects for delete to authenticated using (bucket_id='project-files' and (select private.is_senix_admin()));
