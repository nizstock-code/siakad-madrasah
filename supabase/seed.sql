-- =============================================================================
-- SEED DATA REALISTIS - SIAKAD MA NURUL ISLAM TENGARAN
-- Jalankan SETELAH migrasi 001..004
-- =============================================================================

-- 1. Pengaturan Madrasah (Singleton id = 1)
insert into public.pengaturan (
  id, nama_madrasah, nsm, npsn, tahun_ajaran, semester_aktif, nama_kepala, nip_kepala, alamat
) values (
  1,
  'MA Nurul Islam Tengaran',
  '131234040001',
  '',
  '2026/2027',
  'Ganjil',
  'Dr. H. Muhammad Ridwan, M.Pd.I.',
  '19720817 199803 1 004',
  'Jl. Salatiga–Solo Km 8, Kaligandu, RT 11/RW 03, Klero (Karangduren), Kec. Tengaran, Kabupaten Semarang, Jawa Tengah 50775'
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
  ('X IPA 1', 'X', 'IPA', 'M. Hasan Basri, S.Pd.I.', 32),
  ('XI-MIPA 1', 'XI', 'IPA', 'Nurul Hidayah, S.Pd., Gr.', 32),
  ('XII IPA 1', 'XII', 'IPA', 'Dra. Hj. Siti Aminah, M.Pd.', 30)
on conflict (nama_kelas) do update set
  wali_kelas = excluded.wali_kelas;

-- 3. Guru & Staf (Sinkron dengan 6 Akun Dummy Multi-Role)
insert into public.guru (nip, nama, mapel, jabatan, no_hp, status)
values
  ('197603222005012006', 'Dra. Hj. Siti Aminah, M.Pd.', 'Matematika', 'Waka Kurikulum', '081228451003', 'Aktif'),
  ('198311092011011007', 'M. Hasan Basri, S.Pd.I.', 'Al-Qur''an Hadits', 'Waka Kesiswaan', '081228451004', 'Aktif'),
  ('199106152019032011', 'Nurul Hidayah, S.Pd., Gr.', 'Biologi', 'Wali Kelas XI-MIPA 1', '081228451005', 'Aktif'),
  ('198909242015031005', 'Abdul Rahman, S.Si.', 'Fisika', 'Guru Mapel', '081228451006', 'Aktif'),
  ('198405222014021001', 'Ust. Abdurrahman, Lc., M.A.', 'Bahasa Arab', 'Guru Mapel', '081234567005', 'Aktif'),
  ('198709102016042009', 'Dewi Kartika Sari, M.Pd.', 'Ekonomi', 'Kepala Lab IPS', '081234567006', 'Aktif')
on conflict (nip) do update set
  nama = excluded.nama,
  mapel = excluded.mapel,
  jabatan = excluded.jabatan,
  no_hp = excluded.no_hp;

-- 4. Siswa
insert into public.siswa (nis, nisn, nama, jk, kelas_id, no_hp, status)
select v.nis, v.nisn, v.nama, v.jk, k.id, v.no_hp, v.status
from (values
  ('2026001', '0081234501', 'Ahmad Zaki Al-Farizi', 'L', 'X IPA 1', '085611110001', 'Aktif'),
  ('2026002', '0081234502', 'Aisyah Putri Ramadhani', 'P', 'X IPA 1', '085611110002', 'Aktif'),
  ('2026003', '0081234503', 'Bilal Hakim Pratama', 'L', 'X IPA 1', '085611110003', 'Aktif'),
  ('2025004', '0071234504', 'Farah Diba Khairunnisa', 'P', 'XI-MIPA 1', '085611110004', 'Aktif'),
  ('2025005', '0071234505', 'Ilham Saputra', 'L', 'XI-MIPA 1', '085611110005', 'Aktif'),
  ('2025006', '0071234506', 'Jihan Maulida', 'P', 'XI-MIPA 1', '085611110006', 'Aktif'),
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
  ('Senin', '07.00 - 08.30', 'XII IPA 1', 'Matematika', 'Dra. Hj. Siti Aminah, M.Pd.', 'R. 301'),
  ('Senin', '08.30 - 10.00', 'XII IPA 1', 'Fisika', 'Abdul Rahman, S.Si.', 'Lab Fisika'),
  ('Selasa', '07.00 - 08.30', 'X IPA 1', 'Al-Qur''an Hadits', 'M. Hasan Basri, S.Pd.I.', 'R. 101'),
  ('Rabu', '07.00 - 08.30', 'XI-MIPA 1', 'Biologi', 'Nurul Hidayah, S.Pd., Gr.', 'Lab Biologi'),
  ('Kamis', '08.30 - 10.00', 'XI-MIPA 1', 'Fisika', 'Abdul Rahman, S.Si.', 'Lab Fisika'),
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
  ('2025006', 'Hadir', ''),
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
  ('2025004', 'Biologi', 'Ganjil', 91, 89, 93, 'Aktif dalam praktikum laboratorium.'),
  ('2025005', 'Biologi', 'Ganjil', 78, 76, 82, 'Perlu peningkatan kehadiran dan ketepatan waktu.'),
  ('2025006', 'Biologi', 'Ganjil', 89, 87, 90, 'Konsisten dan teliti dalam tugas.'),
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
-- 10. AKUN PENGGUNA SUPABASE AUTH (6 AKUN DUMMY REALISTIS MULTI-ROLE)
-- =============================================================================
-- Buat 6 akun terlebih dahulu melalui Supabase Dashboard:
--   Authentication -> Users -> Add User (centang "Auto Confirm User")
-- atau melalui menu Manajemen Pengguna (Edge Function admin-users).
-- Lalu jalankan UPDATE di bawah untuk menyinkronkan profil & Multi-Role:
--
-- 1) Admin / TU
-- update public.pengguna set
--   role = 'admin', roles = array['admin'], username = 'ahmad.fauzan',
--   nama = 'Ahmad Fauzan, S.Kom.', gelar_depan = '', gelar_belakang = 'S.Kom.',
--   nip = '198805142014031002', no_hp = '081228451001',
--   alamat = 'Jl. Raya Tengaran No. 18, Kec. Tengaran, Kab. Semarang',
--   kelas_binaan = '', mapel_ampu = ''
-- where email = 'admin@manista.sch.id';
--
-- 2) Kepala Madrasah
-- update public.pengguna set
--   role = 'kepsek', roles = array['kepsek'], username = 'm.ridwan',
--   nama = 'Dr. H. Muhammad Ridwan, M.Pd.I.', gelar_depan = 'Dr. H.', gelar_belakang = 'M.Pd.I.',
--   nip = '197208171998031004', no_hp = '081228451002',
--   alamat = 'Jl. Diponegoro No. 45, Salatiga, Jawa Tengah',
--   kelas_binaan = '', mapel_ampu = ''
-- where email = 'kepsek@manista.sch.id';
--
-- 3) Waka Kurikulum (juga Guru)
-- update public.pengguna set
--   role = 'waka_kurikulum', roles = array['waka_kurikulum', 'guru'], username = 'siti.aminah',
--   nama = 'Dra. Hj. Siti Aminah, M.Pd.', gelar_depan = 'Dra. Hj.', gelar_belakang = 'M.Pd.',
--   nip = '197603222005012006', no_hp = '081228451003',
--   alamat = 'Perum. Griya Asri Blok B-4, Tengaran, Kab. Semarang',
--   guru_id = (select id from public.guru where nip = '197603222005012006' limit 1),
--   kelas_binaan = '', mapel_ampu = 'Matematika'
-- where email = 'kurikulum@manista.sch.id';
--
-- 4) Waka Kesiswaan (juga Guru)
-- update public.pengguna set
--   role = 'waka_kesiswaan', roles = array['waka_kesiswaan', 'guru'], username = 'hasan.basri',
--   nama = 'M. Hasan Basri, S.Pd.I.', gelar_depan = '', gelar_belakang = 'S.Pd.I.',
--   nip = '198311092011011007', no_hp = '081228451004',
--   alamat = 'Desa Klero RT 04/RW 02, Kec. Tengaran, Kab. Semarang',
--   guru_id = (select id from public.guru where nip = '198311092011011007' limit 1),
--   kelas_binaan = '', mapel_ampu = 'Al-Qur''an Hadits'
-- where email = 'kesiswaan@manista.sch.id';
--
-- 5) Wali Kelas XI-MIPA 1 (juga Guru)
-- update public.pengguna set
--   role = 'wali_kelas', roles = array['wali_kelas', 'guru'], username = 'nurul.hidayah',
--   nama = 'Nurul Hidayah, S.Pd., Gr.', gelar_depan = '', gelar_belakang = 'S.Pd., Gr.',
--   nip = '199106152019032011', no_hp = '081228451005',
--   alamat = 'Desa Karangduren RT 08/RW 03, Tengaran, Kab. Semarang',
--   guru_id = (select id from public.guru where nip = '199106152019032011' limit 1),
--   kelas_binaan = 'XI-MIPA 1', mapel_ampu = 'Biologi'
-- where email = 'walikelas@manista.sch.id';
--
-- 6) Guru Mapel
-- update public.pengguna set
--   role = 'guru', roles = array['guru'], username = 'abdul.rahman',
--   nama = 'Abdul Rahman, S.Si.', gelar_depan = '', gelar_belakang = 'S.Si.',
--   nip = '198909242015031005', no_hp = '081228451006',
--   alamat = 'Jl. Kaligandu No. 27, Kec. Tengaran, Kab. Semarang',
--   guru_id = (select id from public.guru where nip = '198909242015031005' limit 1),
--   kelas_binaan = '', mapel_ampu = 'Fisika'
-- where email = 'guru@manista.sch.id';
