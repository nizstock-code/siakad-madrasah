-- =============================================================================
-- MIGRASI 009: PENGATURAN TAMPILAN & BRANDING + PUBLIC SELECT PENGATURAN
-- Aman dijalankan ulang (idempotent)
-- =============================================================================

-- 1. Tambah kolom branding & tampilan pada public.pengaturan
alter table public.pengaturan
  add column if not exists logo_login_url text not null default '/logo-manista.png';

alter table public.pengaturan
  add column if not exists logo_utama_url text not null default '';

alter table public.pengaturan
  add column if not exists favicon_url text not null default '/favicon.png';

alter table public.pengaturan
  add column if not exists tema_default text not null default 'classic-madrasah';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'pengaturan_tema_default_check'
      and conrelid = 'public.pengaturan'::regclass
  ) then
    alter table public.pengaturan
      add constraint pengaturan_tema_default_check
      check (tema_default in ('classic-madrasah', 'liquid-glass', 'dark-glass'));
  end if;
end $$;

alter table public.pengaturan
  add column if not exists izinkan_ganti_tema boolean not null default true;

alter table public.pengaturan
  add column if not exists app_title text not null default 'SIAKAD MANISTA — MA Nurul Islam Tengaran';

alter table public.pengaturan
  add column if not exists app_header_name text not null default 'SIAKAD MANISTA';

alter table public.pengaturan
  add column if not exists login_subtitle text not null default 'Masuk ke Portal Akademik MA Nurul Islam Tengaran';

alter table public.pengaturan
  add column if not exists login_watermark text not null default 'Dibuat oleh MA Nurul Islam Tengaran';

-- 2. Backfill logo_utama_url dari logo_url lama jika masih kosong
update public.pengaturan
set logo_utama_url = logo_url
where id = 1
  and coalesce(logo_utama_url, '') = ''
  and coalesce(logo_url, '') <> '';

-- 3. Izinkan SELECT publik (anon & authenticated) KHUSUS untuk tabel public.pengaturan
--    agar halaman Login dapat memuat logo, favicon, tema, dan teks branding terbaru sebelum user login.
--    Tabel lain tetap tidak diberikan akses kepada anon.
grant select on table public.pengaturan to anon;

drop policy if exists "pengaturan_select_active" on public.pengaturan;
drop policy if exists "pengaturan_select_public" on public.pengaturan;
create policy "pengaturan_select_public"
  on public.pengaturan for select
  to anon, authenticated
  using (id = 1);

drop policy if exists "pengaturan_write_admin" on public.pengaturan;
create policy "pengaturan_write_admin"
  on public.pengaturan for insert
  to authenticated
  with check (private.has_any_role(array['admin']));

drop policy if exists "pengaturan_update_admin" on public.pengaturan;
create policy "pengaturan_update_admin"
  on public.pengaturan for update
  to authenticated
  using (private.has_any_role(array['admin']))
  with check (private.has_any_role(array['admin']));

-- 4. Perbarui RPC publik get_madrasah_branding() agar mengembalikan seluruh field branding & tampilan
drop function if exists public.get_madrasah_branding();
create function public.get_madrasah_branding()
returns table (
  nama_madrasah text,
  nsm text,
  npsn text,
  tahun_ajaran text,
  semester_aktif text,
  alamat text,
  logo_url text,
  logo_login_url text,
  logo_utama_url text,
  favicon_url text,
  tema_default text,
  izinkan_ganti_tema boolean,
  app_title text,
  app_header_name text,
  login_subtitle text,
  login_watermark text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.nama_madrasah,
    p.nsm,
    p.npsn,
    p.tahun_ajaran,
    p.semester_aktif,
    p.alamat,
    p.logo_url,
    p.logo_login_url,
    p.logo_utama_url,
    p.favicon_url,
    p.tema_default,
    p.izinkan_ganti_tema,
    p.app_title,
    p.app_header_name,
    p.login_subtitle,
    p.login_watermark
  from public.pengaturan p
  where p.id = 1
  limit 1;
$$;

revoke all on function public.get_madrasah_branding() from public;
grant execute on function public.get_madrasah_branding() to anon, authenticated, service_role;
