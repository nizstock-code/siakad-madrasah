-- =============================================================================
-- MIGRASI 003: LOGO MADRASAH + NPSN + STORAGE BUCKET + PUBLIC BRANDING RPC
-- Aman dijalankan ulang (idempotent)
-- =============================================================================

-- 1. Tambah kolom npsn & logo_url pada public.pengaturan
alter table public.pengaturan
  add column if not exists npsn text not null default '';

alter table public.pengaturan
  add column if not exists logo_url text not null default '';

alter table public.pengaturan
  alter column nama_madrasah set default 'MA Nurul Islam Tengaran';

-- 2. RPC publik ringan khusus halaman Login (hanya info branding non-sensitif)
create or replace function public.get_madrasah_branding()
returns table (
  nama_madrasah text,
  nsm text,
  npsn text,
  tahun_ajaran text,
  semester_aktif text,
  alamat text,
  logo_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.nama_madrasah,
    p.nsm,
    p.npsn,
    p.tahun_ajaran,
    p.semester_aktif,
    p.alamat,
    p.logo_url
  from public.pengaturan p
  where p.id = 1
  limit 1;
$$;

revoke all on function public.get_madrasah_branding() from public;
grant execute on function public.get_madrasah_branding() to anon, authenticated, service_role;

-- 3. Storage bucket publik untuk logo madrasah
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'madrasah-assets',
  'madrasah-assets',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

-- 4. RLS policies untuk storage.objects (bucket madrasah-assets)
drop policy if exists "madrasah_assets_public_select" on storage.objects;
create policy "madrasah_assets_public_select"
  on storage.objects for select
  to public
  using (bucket_id = 'madrasah-assets');

drop policy if exists "madrasah_assets_admin_insert" on storage.objects;
create policy "madrasah_assets_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'madrasah-assets'
    and private.has_any_role(array['admin'])
  );

drop policy if exists "madrasah_assets_admin_update" on storage.objects;
create policy "madrasah_assets_admin_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'madrasah-assets'
    and private.has_any_role(array['admin'])
  )
  with check (
    bucket_id = 'madrasah-assets'
    and private.has_any_role(array['admin'])
  );

drop policy if exists "madrasah_assets_admin_delete" on storage.objects;
create policy "madrasah_assets_admin_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'madrasah-assets'
    and private.has_any_role(array['admin'])
  );
