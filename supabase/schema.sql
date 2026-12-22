-- SENIX PORTFOLIO — à exécuter dans Supabase > SQL Editor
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

-- Tout le monde peut lire uniquement les projets publiés.
create policy "Public can read published projects"
on public.projects for select
using (published = true);

-- Les utilisateurs connectés peuvent gérer les projets.
-- Pour un portfolio personnel, crée un seul compte administrateur dans Supabase Auth.
create policy "Authenticated users can manage projects"
on public.projects for all
to authenticated
using (auth.uid() is not null)
with check (auth.uid() is not null);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-images', 'project-images', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

create policy "Public can view project images"
on storage.objects for select
using (bucket_id = 'project-images');

create policy "Authenticated users can upload project images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'project-images' and auth.uid() is not null);

create policy "Authenticated users can update project images"
on storage.objects for update
to authenticated
using (bucket_id = 'project-images' and auth.uid() is not null)
with check (bucket_id = 'project-images' and auth.uid() is not null);

create policy "Authenticated users can delete project images"
on storage.objects for delete
to authenticated
using (bucket_id = 'project-images' and auth.uid() is not null);

-- Important : n'active pas l'inscription publique dans Supabase Auth.
-- Crée manuellement ton compte administrateur depuis Supabase Dashboard.