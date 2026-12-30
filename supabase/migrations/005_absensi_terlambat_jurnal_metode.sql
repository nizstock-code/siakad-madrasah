-- =============================================================================
-- MIGRASI 005: STATUS ABSENSI 'Terlambat' + KOLOM metode JURNAL + RLS JADWAL
--              + SEED SISWA XI-MIPA 1 & JADWAL KANONIK 16 SLOT (0 KRES)
-- Aman dijalankan ulang (idempotent)
-- =============================================================================

-- 1. Upgrade CHECK constraint status pada public.absensi agar mendukung 'Terlambat'
alter table public.absensi
  drop constraint if exists absensi_status_check;

alter table public.absensi
  add constraint absensi_status_check
  check (status in ('Hadir', 'Sakit', 'Izin', 'Alpha', 'Terlambat'));

-- 2. Tambah kolom metode pada public.jurnal_mengajar
alter table public.jurnal_mengajar
  add column if not exists metode text not null default '';

-- 3. Upgrade RLS SELECT pada public.jadwal agar guru dapat membaca slot miliknya
--    baik berdasarkan mapel_ampu maupun kesesuaian guru_nama dengan pengguna.nama
drop policy if exists "jadwal_select_scoped" on public.jadwal;
create policy "jadwal_select_scoped"
  on public.jadwal for select to authenticated
  using (
    private.has_any_role(array['admin', 'kepsek', 'waka_kurikulum', 'waka_kesiswaan', 'wali_kelas'])
    or (
      private.has_any_role(array['guru'])
      and (
        private.current_user_mapel() is null
        or lower(trim(mapel)) = lower(private.current_user_mapel())
        or lower(trim(guru_nama)) = lower(trim(coalesce(
          (select p.nama from public.pengguna p where p.id = (select auth.uid()) limit 1),
          ''
        )))
      )
    )
  );

-- 4. Pastikan 4 siswa aktif tersedia di kelas XI-MIPA 1 untuk uji presensi
insert into public.siswa (nis, nisn, nama, jk, kelas_id, no_hp, status)
select v.nis, v.nisn, v.nama, v.jk, k.id, v.no_hp, v.status
from (values
  ('2025011', '0071234511', 'Nadia Rahmawati', 'P', 'XI-MIPA 1', '085611110011', 'Aktif'),
  ('2025012', '0071234512', 'Rafi Akbar Pratama', 'L', 'XI-MIPA 1', '085611110012', 'Aktif'),
  ('2025013', '0071234513', 'Siti Aisyah Azzahra', 'P', 'XI-MIPA 1', '085611110013', 'Aktif'),
  ('2025014', '0071234514', 'Dimas Fajar Nugroho', 'L', 'XI-MIPA 1', '085611110014', 'Aktif')
) as v(nis, nisn, nama, jk, nama_kelas, no_hp, status)
join public.kelas k on k.nama_kelas = v.nama_kelas
on conflict (nis) do nothing;

-- 5. Segarkan jadwal kanonik 16 slot (0 kres) hanya jika masih berisi nama guru lama
--    atau jumlah baris masih sedikit (< 8) agar jadwal kustom di masa depan tidak tertimpa.
do $$
declare
  has_legacy boolean;
  total_rows integer;
begin
  select exists (
    select 1 from public.jadwal
    where guru_nama in (
      'Siti Aminah, S.Si., M.Pd.',
      'Muhammad Rizqi, S.Pd.',
      'Drs. H. Mahmud Yunus, M.Pd.I',
      'Nur Hidayah, S.Pd.'
    )
  ) into has_legacy;

  select count(*)::int into total_rows from public.jadwal;

  if has_legacy or total_rows < 8 then
    -- Putuskan referensi sementara dari jurnal_mengajar lama jika mengarah ke id jadwal lama
    update public.jurnal_mengajar set jadwal_id = null where jadwal_id is not null;
    delete from public.jadwal;

    insert into public.jadwal (hari, jam, kelas_id, mapel, guru_nama, ruang)
    select v.hari, v.jam, k.id, v.mapel, v.guru_nama, v.ruang
    from (values
      -- Senin
      ('Senin',  '07.15–08.45', 'XII IPA 1', 'Matematika',        'Dra. Hj. Siti Aminah, M.Pd.',   'R. 301'),
      ('Senin',  '08.45–10.15', 'XII IPA 1', 'Fisika',            'Abdul Rahman, S.Si.',           'Lab Fisika'),
      ('Senin',  '07.15–08.45', 'XI-MIPA 1', 'Biologi',           'Nurul Hidayah, S.Pd., Gr.',     'Lab Biologi'),
      ('Senin',  '10.35–12.05', 'X IPA 1',   'Al-Qur''an Hadits', 'M. Hasan Basri, S.Pd.I.',       'R. 101'),
      -- Selasa
      ('Selasa', '07.15–08.45', 'X IPA 1',   'Matematika',        'Dra. Hj. Siti Aminah, M.Pd.',   'R. 101'),
      ('Selasa', '08.45–10.15', 'XI-MIPA 1', 'Fisika',            'Abdul Rahman, S.Si.',           'Lab Fisika'),
      ('Selasa', '10.35–12.05', 'XII IPA 1', 'Bahasa Arab',       'Ust. Abdurrahman, Lc., M.A.',   'R. 301'),
      -- Rabu
      ('Rabu',   '07.15–08.45', 'XI-MIPA 1', 'Matematika',        'Dra. Hj. Siti Aminah, M.Pd.',   'R. 201'),
      ('Rabu',   '08.45–10.15', 'XII IPA 1', 'Al-Qur''an Hadits', 'M. Hasan Basri, S.Pd.I.',       'R. 301'),
      ('Rabu',   '10.35–12.05', 'X IPA 1',   'Bahasa Arab',       'Ust. Abdurrahman, Lc., M.A.',   'R. 101'),
      ('Rabu',   '12.45–14.15', 'XI-MIPA 1', 'Biologi',           'Nurul Hidayah, S.Pd., Gr.',     'Lab Biologi'),
      -- Kamis
      ('Kamis',  '07.15–08.45', 'X IPA 1',   'Fisika',            'Abdul Rahman, S.Si.',           'Lab Fisika'),
      ('Kamis',  '08.45–10.15', 'XI-MIPA 1', 'Ekonomi',           'Dewi Kartika Sari, M.Pd.',      'R. 201'),
      ('Kamis',  '10.35–12.05', 'XII IPA 1', 'Biologi',           'Nurul Hidayah, S.Pd., Gr.',     'Lab Biologi'),
      -- Jumat
      ('Jumat',  '07.15–08.45', 'XI-MIPA 1', 'Al-Qur''an Hadits', 'M. Hasan Basri, S.Pd.I.',       'R. 201'),
      -- Sabtu
      ('Sabtu',  '08.45–10.15', 'X IPA 1',   'Ekonomi',           'Dewi Kartika Sari, M.Pd.',      'R. 101')
    ) as v(hari, jam, nama_kelas, mapel, guru_nama, ruang)
    join public.kelas k on k.nama_kelas = v.nama_kelas;
  end if;
end;
$$;
