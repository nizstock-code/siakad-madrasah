-- =============================================================================
-- MIGRASI 004: PROFIL PENGGUNA LENGKAP, AVATAR STORAGE, SELF-UPDATE RLS & SEED 6 AKUN
-- Aman dijalankan ulang (idempotent)
-- =============================================================================

-- 1. Tambah kolom profil lengkap pada public.pengguna
alter table public.pengguna
  add column if not exists gelar_depan text not null default '';

alter table public.pengguna
  add column if not exists gelar_belakang text not null default '';

alter table public.pengguna
  add column if not exists nip text not null default '';

alter table public.pengguna
  add column if not exists no_hp text not null default '';

alter table public.pengguna
  add column if not exists alamat text not null default '';

alter table public.pengguna
  add column if not exists avatar_url text not null default '';

create index if not exists idx_pengguna_nip
  on public.pengguna(nip)
  where nip <> '';

-- 2. Trigger proteksi kolom hak akses agar user non-admin tidak bisa eskalasi role sendiri
create or replace function private.protect_pengguna_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Hanya berlaku saat diakses dari peran PostgREST authenticated non-admin
  if current_user = 'authenticated' and not private.has_any_role(array['admin']) then
    new.role := old.role;
    new.roles := old.roles;
    new.is_active := old.is_active;
    new.guru_id := old.guru_id;
    new.kelas_binaan := old.kelas_binaan;
    new.mapel_ampu := old.mapel_ampu;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pengguna_protect_privileged on public.pengguna;
create trigger trg_pengguna_protect_privileged
  before update on public.pengguna
  for each row execute function private.protect_pengguna_privileged_columns();

-- 3. Kebijakan RLS agar setiap pengguna aktif bisa memperbarui profilnya sendiri
drop policy if exists "pengguna_update_self" on public.pengguna;
create policy "pengguna_update_self"
  on public.pengguna for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- 4. Kebijakan Supabase Storage untuk foto profil (PP) per pengguna di bucket madrasah-assets
--    Path: avatars/<auth.uid()>/avatar.<ext>
--    Upsert membutuhkan SELECT (sudah dicakup madrasah_assets_public_select) + INSERT + UPDATE
drop policy if exists "madrasah_assets_avatar_self_insert" on storage.objects;
create policy "madrasah_assets_avatar_self_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'madrasah-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "madrasah_assets_avatar_self_update" on storage.objects;
create policy "madrasah_assets_avatar_self_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'madrasah-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'madrasah-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "madrasah_assets_avatar_self_delete" on storage.objects;
create policy "madrasah_assets_avatar_self_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'madrasah-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- 5. Perbarui nama placeholder lama 'Administrator TU' menjadi akun realistis Admin/TU
update public.pengguna
set
  nama = 'Ahmad Fauzan, S.Kom.',
  gelar_depan = '',
  gelar_belakang = 'S.Kom.',
  nip = case when nip = '' then '198805142014031002' else nip end,
  no_hp = case when no_hp = '' then '081228451001' else no_hp end,
  alamat = case when alamat = '' then 'Jl. Raya Tengaran No. 18, Kec. Tengaran, Kab. Semarang' else alamat end
where lower(trim(nama)) = 'administrator tu'
  and role = 'admin';

-- 6. Pastikan kelas XI-MIPA 1 & data guru realistis tersedia untuk sinkronisasi 6 role
insert into public.kelas (nama_kelas, tingkat, jurusan, wali_kelas, kapasitas)
values
  ('XI-MIPA 1', 'XI', 'IPA', 'Nurul Hidayah, S.Pd., Gr.', 32)
on conflict (nama_kelas) do update set
  wali_kelas = excluded.wali_kelas;

insert into public.guru (nip, nama, mapel, jabatan, no_hp, status)
values
  ('197603222005012006', 'Dra. Hj. Siti Aminah, M.Pd.', 'Matematika', 'Waka Kurikulum', '081228451003', 'Aktif'),
  ('198311092011011007', 'M. Hasan Basri, S.Pd.I.', 'Al-Qur''an Hadits', 'Waka Kesiswaan', '081228451004', 'Aktif'),
  ('199106152019032011', 'Nurul Hidayah, S.Pd., Gr.', 'Biologi', 'Wali Kelas XI-MIPA 1', '081228451005', 'Aktif'),
  ('198909242015031005', 'Abdul Rahman, S.Si.', 'Fisika', 'Guru Mapel', '081228451006', 'Aktif')
on conflict (nip) do update set
  nama = excluded.nama,
  mapel = excluded.mapel,
  jabatan = excluded.jabatan,
  no_hp = excluded.no_hp;
