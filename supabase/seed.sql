-- =============================================================================
-- SEED DATA REALISTIS - SIAKAD MA CENDEKIA NUSANTARA
-- Jalankan SETELAH supabase/migrations/001_initial_schema.sql
-- =============================================================================

-- 1. Pengaturan Madrasah (Singleton id = 1)
insert into public.pengaturan (
  id, nama_madrasah, nsm, tahun_ajaran, semester_aktif, nama_kepala, nip_kepala, alamat
) values (
  1,
  'MA Cendekia Nusantara',
  '131234040001',
  '2026/2027',
  'Ganjil',
  'Dr. H. Ahmad Fauzi, M.Pd.I',
  '19750812 200501 1 003',
  'Jl. Pendidikan Islam No. 12, Yogyakarta'
)
on conflict (id) do update set
  nama_madrasah = excluded.nama_madrasah,
  nsm = excluded.nsm,
  tahun_ajaran = excluded.tahun_ajaran,
  semester_aktif = excluded.semester_aktif,
  nama_kepala = excluded.nama_kepala,
  nip_kepala = excluded.nip_kepala,
  alamat = excluded.alamat;

-- 2. Kelas
insert into public.kelas (nama_kelas, tingkat, jurusan, wali_kelas, kapasitas)
values
  ('X IPA 1', 'X', 'IPA', 'Drs. H. Mahmud Yunus, M.Pd.I', 32),
  ('XI IPS 1', 'XI', 'IPS', 'Nur Hidayah, S.Pd.', 32),
  ('XII IPA 1', 'XII', 'IPA', 'Siti Aminah, S.Si., M.Pd.', 30)
on conflict (nama_kelas) do nothing;

-- 3. Guru & Staf
insert into public.guru (nip, nama, mapel, jabatan, no_hp, status)
values
  ('198204122009011004', 'Drs. H. Mahmud Yunus, M.Pd.I', 'Al-Qur''an Hadits', 'Wali Kelas X IPA 1', '081234567001', 'Aktif'),
  ('198607192011012008', 'Siti Aminah, S.Si., M.Pd.', 'Matematika', 'Wali Kelas XII IPA 1', '081234567002', 'Aktif'),
  ('198911032015031002', 'Muhammad Rizqi, S.Pd.', 'Fisika', 'Guru Mapel', '081234567003', 'Aktif'),
  ('199002142019032005', 'Nur Hidayah, S.Pd.', 'Ekonomi', 'Wali Kelas XI IPS 1', '081234567004', 'Aktif'),
  ('198405222014021001', 'Ust. Abdurrahman, Lc., M.A.', 'Bahasa Arab', 'Guru Mapel', '081234567005', 'Aktif'),
  ('198709102016042009', 'Dewi Kartika Sari, M.Pd.', 'Biologi', 'Kepala Lab IPA', '081234567006', 'Aktif')
on conflict (nip) do nothing;

-- 4. Siswa
insert into public.siswa (nis, nisn, nama, jk, kelas_id, no_hp, status)
select v.nis, v.nisn, v.nama, v.jk, k.id, v.no_hp, v.status
from (values
  ('2026001', '0081234501', 'Ahmad Zaki Al-Farizi', 'L', 'X IPA 1', '085611110001', 'Aktif'),
  ('2026002', '0081234502', 'Aisyah Putri Ramadhani', 'P', 'X IPA 1', '085611110002', 'Aktif'),
  ('2026003', '0081234503', 'Bilal Hakim Pratama', 'L', 'X IPA 1', '085611110003', 'Aktif'),
  ('2025004', '0071234504', 'Farah Diba Khairunnisa', 'P', 'XI IPS 1', '085611110004', 'Aktif'),
  ('2025005', '0071234505', 'Ilham Saputra', 'L', 'XI IPS 1', '085611110005', 'Aktif'),
  ('2025006', '0071234506', 'Jihan Maulida', 'P', 'XI IPS 1', '085611110006', 'Aktif'),
  ('2024007', '0061234507', 'Khalid Al-Walid', 'L', 'XII IPA 1', '085611110007', 'Aktif'),
  ('2024008', '0061234508', 'Laila Nurjannah', 'P', 'XII IPA 1', '085611110008', 'Aktif'),
  ('2024009', '0061234509', 'Muhammad Rayhan', 'L', 'XII IPA 1', '085611110009', 'Aktif'),
  ('2024010', '0061234510', 'Zahra Amelia Putri', 'P', 'XII IPA 1', '085611110010', 'Aktif')
) as v(nis, nisn, nama, jk, nama_kelas, no_hp, status)
join public.kelas k on k.nama_kelas = v.nama_kelas
on conflict (nis) do nothing;

-- 5. Jadwal Pelajaran
insert into public.jadwal (hari, jam, kelas_id, mapel, guru_nama, ruang)
select v.hari, v.jam, k.id, v.mapel, v.guru_nama, v.ruang
from (values
  ('Senin', '07.00 - 08.30', 'XII IPA 1', 'Matematika', 'Siti Aminah, S.Si., M.Pd.', 'R. 301'),
  ('Senin', '08.30 - 10.00', 'XII IPA 1', 'Fisika', 'Muhammad Rizqi, S.Pd.', 'Lab Fisika'),
  ('Selasa', '07.00 - 08.30', 'X IPA 1', 'Al-Qur''an Hadits', 'Drs. H. Mahmud Yunus, M.Pd.I', 'R. 101'),
  ('Rabu', '07.00 - 08.30', 'XI IPS 1', 'Ekonomi', 'Nur Hidayah, S.Pd.', 'R. 202'),
  ('Kamis', '08.30 - 10.00', 'X IPA 1', 'Fisika', 'Muhammad Rizqi, S.Pd.', 'Lab Fisika'),
  ('Jumat', '07.30 - 09.00', 'XII IPA 1', 'Bahasa Arab', 'Ust. Abdurrahman, Lc., M.A.', 'R. 301')
) as v(hari, jam, nama_kelas, mapel, guru_nama, ruang)
join public.kelas k on k.nama_kelas = v.nama_kelas
where not exists (select 1 from public.jadwal);

-- 6. Absensi Hari Ini (WIB)
insert into public.absensi (tanggal, siswa_id, kelas_id, status, keterangan)
select (timezone('Asia/Jakarta', now()))::date, s.id, s.kelas_id, v.status, v.keterangan
from (values
  ('2026001', 'Hadir', ''),
  ('2026002', 'Hadir', ''),
  ('2026003', 'Izin', 'Lomba MTQ Kabupaten'),
  ('2025004', 'Hadir', ''),
  ('2025005', 'Alpha', 'Belum ada keterangan'),
  ('2024007', 'Hadir', ''),
  ('2024008', 'Hadir', ''),
  ('2024009', 'Sakit', 'Demam (surat dokter)'),
  ('2024010', 'Hadir', '')
) as v(nis, status, keterangan)
join public.siswa s on s.nis = v.nis
on conflict (tanggal, siswa_id) do nothing;

-- 7. Nilai Rapor
insert into public.nilai (siswa_id, mapel, semester, tugas, uts, uas, catatan_wali)
select s.id, v.mapel, v.semester, v.tugas, v.uts, v.uas, v.catatan_wali
from (values
  ('2024007', 'Matematika', 'Ganjil', 90, 88, 92, 'Sangat tekun dan aktif membantu teman.'),
  ('2024008', 'Matematika', 'Ganjil', 95, 92, 96, 'Prestasi akademik sangat membanggakan.'),
  ('2024009', 'Matematika', 'Ganjil', 80, 78, 84, 'Perlu menjaga kesehatan dan konsistensi belajar.'),
  ('2024010', 'Matematika', 'Ganjil', 88, 86, 90, 'Meningkat pesat di semester ini.'),
  ('2024007', 'Fisika', 'Ganjil', 86, 84, 88, ''),
  ('2024008', 'Fisika', 'Ganjil', 92, 90, 94, ''),
  ('2026001', 'Fisika', 'Ganjil', 84, 80, 85, '')
) as v(nis, mapel, semester, tugas, uts, uas, catatan_wali)
join public.siswa s on s.nis = v.nis
on conflict (siswa_id, mapel, semester) do nothing;

-- 8. Kesiswaan (Poin Prestasi & Pelanggaran)
insert into public.kesiswaan (siswa_id, jenis, kategori, poin, tanggal, keterangan)
select s.id, v.jenis, v.kategori, v.poin, (timezone('Asia/Jakarta', now()))::date, v.keterangan
from (values
  ('2024008', 'Prestasi', 'Akademik', 25, 'Juara 1 KSM Matematika Tingkat Provinsi'),
  ('2024007', 'Prestasi', 'Keagamaan', 15, 'Juara 2 Tahfidz 5 Juz Tingkat Kabupaten'),
  ('2025005', 'Pelanggaran', 'Kedisiplinan', -10, 'Terlambat hadir upacara bendera 2 kali'),
  ('2026003', 'Prestasi', 'Ekstrakurikuler', 10, 'Peserta Terbaik Pramuka Penegak')
) as v(nis, jenis, kategori, poin, keterangan)
join public.siswa s on s.nis = v.nis
where not exists (select 1 from public.kesiswaan);

-- 9. Pengumuman
insert into public.pengumuman (judul, isi, kategori, tanggal)
select v.judul, v.isi, v.kategori, (timezone('Asia/Jakarta', now()))::date
from (values
  ('Pembagian Rapor Semester Ganjil 2026/2027', 'Pembagian rapor dilaksanakan hari Sabtu pukul 08.00 - 11.30 WIB di ruang kelas masing-masing bersama wali murid.', 'Akademik'),
  ('Batas Akhir Input Nilai UTS & UAS', 'Seluruh bapak/ibu guru diharapkan menyelesaikan input nilai rapor sebelum rapat pleno evaluasi semester.', 'Ujian'),
  ('Rapat Koordinasi Wali Kelas & Kesiswaan', 'Dimohon kehadiran seluruh wali kelas X, XI, dan XII di Aula Utama Madrasah pukul 13.00 WIB.', 'Rapat')
) as v(judul, isi, kategori)
where not exists (select 1 from public.pengumuman);

-- =============================================================================
-- 10. AKUN PENGGUNA SUPABASE AUTH (6 ROLE)
-- =============================================================================
-- Buat 6 akun terlebih dahulu melalui Supabase Dashboard:
--   Authentication -> Users -> Add User ( centang "Auto Confirm User" )
-- Setelah dibuat, trigger on_auth_user_created otomatis mengisi public.pengguna
-- dengan role default 'guru'. Jalankan UPDATE di bawah untuk menetapkan role:
--
-- update public.pengguna set role = 'admin', username = 'admin',
--   nama = 'Budi Santoso, S.Kom.', kelas_binaan = '', mapel_ampu = ''
-- where email = 'admin@macendekia.sch.id';
--
-- update public.pengguna set role = 'kepsek', username = 'kepsek',
--   nama = 'Dr. H. Ahmad Fauzi, M.Pd.I', kelas_binaan = '', mapel_ampu = ''
-- where email = 'kepsek@macendekia.sch.id';
--
-- update public.pengguna set role = 'waka_kurikulum', username = 'kurikulum',
--   nama = 'Dra. Hj. Ratna Dewi, M.Pd.', kelas_binaan = '', mapel_ampu = ''
-- where email = 'kurikulum@macendekia.sch.id';
--
-- update public.pengguna set role = 'waka_kesiswaan', username = 'kesiswaan',
--   nama = 'Ust. Hendra Wijaya, M.Pd.I', kelas_binaan = '', mapel_ampu = ''
-- where email = 'kesiswaan@macendekia.sch.id';
--
-- update public.pengguna set role = 'wali_kelas', username = 'walikelas',
--   nama = 'Siti Aminah, S.Si., M.Pd.', kelas_binaan = 'XII IPA 1', mapel_ampu = 'Matematika'
-- where email = 'siti@macendekia.sch.id';
--
-- update public.pengguna set role = 'guru', username = 'guru',
--   nama = 'Muhammad Rizqi, S.Pd.', kelas_binaan = '', mapel_ampu = 'Fisika'
-- where email = 'rizqi@macendekia.sch.id';
