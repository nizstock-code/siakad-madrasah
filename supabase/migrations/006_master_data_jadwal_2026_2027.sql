-- =============================================================================
-- MIGRASI 006: MASTER DATA & JADWAL KBM RESMI MA NURUL ISLAM TENGARAN
-- TAHUN PELAJARAN 2026/2027 (9 Rombel, 24 Guru, 27 Siswa, 216 Blok Jadwal)
-- Aman dijalankan ulang (idempotent)
-- =============================================================================

-- 1. Perluas CHECK constraint jurusan pada public.kelas agar mendukung 'Umum'
alter table public.kelas
  drop constraint if exists kelas_jurusan_check;

alter table public.kelas
  add constraint kelas_jurusan_check
  check (jurusan in ('Umum', 'IPA', 'IPS', 'Keagamaan'));

-- 2. Perbarui Pengaturan Dasar Madrasah (id = 1)
update public.pengaturan
set
  nama_madrasah = 'MA Nurul Islam Tengaran',
  tahun_ajaran = '2026/2027',
  nama_kepala = 'Nurhadi Susilo, M.Pd.'
where id = 1;

-- 3. Bersihkan jadwal/absensi/jurnal/nilai/kesiswaan lama yang mereferensikan rombel/guru placeholder lama
update public.pengguna set guru_id = null where role <> 'admin';
delete from public.jurnal_mengajar;
delete from public.jadwal;
delete from public.absensi_guru;
delete from public.absensi;
delete from public.nilai;
delete from public.kesiswaan;
delete from public.siswa;
delete from public.guru;
delete from public.kelas;

-- 4. Seed 9 Rombel Kelas Resmi (X.1–XII.3)
insert into public.kelas (nama_kelas, tingkat, jurusan, wali_kelas, kapasitas)
values
  ('X.1', 'X', 'Umum', '', 32),
  ('X.2', 'X', 'Umum', '', 32),
  ('X.3', 'X', 'Umum', '', 32),
  ('XI.1', 'XI', 'Umum', '', 32),
  ('XI.2', 'XI', 'Umum', '', 32),
  ('XI.3', 'XI', 'Umum', '', 32),
  ('XII.1', 'XII', 'Umum', '', 32),
  ('XII.2', 'XII', 'Umum', '', 32),
  ('XII.3', 'XII', 'Umum', '', 32)
on conflict (nama_kelas) do update set
  tingkat = excluded.tingkat,
  jurusan = excluded.jurusan,
  kapasitas = excluded.kapasitas;

-- 5. Seed 24 Guru Resmi MA Nurul Islam Tengaran
insert into public.guru (nama, mapel, jabatan, no_hp, status)
values
  ('Nurhadi Susilo, M.Pd.', 'Akidah Akhlak', 'Guru Mapel', '', 'Aktif'),
  ('Lutfi Chakim, Lc., M.Pd.', 'Nahwu', 'Guru Mapel', '', 'Aktif'),
  ('Nashih Ulwan Ardhana, S.Pd.', 'Akidah Akhlak', 'Guru Mapel', '', 'Aktif'),
  ('Arifaturrohmaniah, S.Pd.', 'Bahasa Indonesia', 'Guru Mapel', '', 'Aktif'),
  ('Wiwin Prihati, S.Pd.I.', 'Shorof', 'Guru Mapel', '', 'Aktif'),
  ('Khodiq Nur Rokhim, S.Pd.', 'Matematika', 'Guru Mapel', '', 'Aktif'),
  ('Faizah Muntazhamah, Lc.', 'Fikih, Istima''', 'Guru Mapel', '', 'Aktif'),
  ('Muhamad Sodikin, S.Ag.', 'Qur''an Hadis, Ilmu Hadis', 'Guru Mapel', '', 'Aktif'),
  ('Anis Cholisatul Masruroh, S.Pd.I.', 'Bahasa Inggris, B. Inggris Lanjut', 'Guru Mapel', '', 'Aktif'),
  ('Muna Sausan Salsabila, S.Pd.', 'P. Pancasila, IPS, Prakarya', 'Guru Mapel', '', 'Aktif'),
  ('Eko Supriyanto, S.T., S.Pd.', 'Penjasorkes, Informatika', 'Guru Mapel', '', 'Aktif'),
  ('Tri Wahyuni, S.Pd.', 'IPS, Ekonomi, Sosiologi', 'Guru Mapel', '', 'Aktif'),
  ('Sahroni, S.Pd.I., M.Pd.', 'SKI, Qiroah', 'Guru Mapel', '', 'Aktif'),
  ('Mohammad Wildan Fanani, Lc.', 'Ilmu Tafsir, Ushul Fiqh, Qiroah', 'Guru Mapel', '', 'Aktif'),
  ('M. Hasan Albanna, S.H.', 'Nahwu, Muhadatsah, Kitabah', 'Guru Mapel', '', 'Aktif'),
  ('Siti Muawanah, S.Pd.I.', 'Akidah Akhlak', 'Guru Mapel', '', 'Aktif'),
  ('Syifa Nur Ikhfatul K., Lc.', 'Muhadatsah', 'Guru Mapel', '', 'Aktif'),
  ('Afifah Nur Chamidah, S.Pd.', 'Fisika, Kimia', 'Guru Mapel', '', 'Aktif'),
  ('M. As''ad Mahmud, Lc.', 'Kitabah', 'Guru Mapel', '', 'Aktif'),
  ('Dr. Purwoko, M.Pd.', 'Qiroah', 'Guru Mapel', '', 'Aktif'),
  ('Ahmad Fauzi, Lc.', 'Nahwu', 'Guru Mapel', '', 'Aktif'),
  ('Khusnul Hakim, S.Pd.', 'Biologi', 'Guru Mapel', '', 'Aktif'),
  ('Danu Iqbal Maulana, S.Kom.', 'Informatika', 'Guru Mapel', '', 'Aktif'),
  ('Kurnia Rahmawati, S.Pd.', 'Bahasa Inggris', 'Guru Mapel', '', 'Aktif');

-- 6. Seed 27 Siswa Aktif (3 siswa per rombel di seluruh 9 kelas)
insert into public.siswa (nis, nisn, nama, jk, kelas_id, no_hp, status)
select v.nis, v.nisn, v.nama, v.jk, k.id, v.no_hp, v.status
from (values
  ('2026001', '0091234501', 'Ahmad Zaki Al-Farizi', 'L', 'X.1', '085611110001', 'Aktif'),
  ('2026002', '0091234502', 'Aisyah Putri Ramadhani', 'P', 'X.1', '085611110002', 'Aktif'),
  ('2026003', '0091234503', 'Bilal Hakim Pratama', 'L', 'X.1', '085611110003', 'Aktif'),
  ('2026004', '0091234504', 'Citra Ayu Lestari', 'P', 'X.2', '085611110004', 'Aktif'),
  ('2026005', '0091234505', 'Dafa Kurniawan', 'L', 'X.2', '085611110005', 'Aktif'),
  ('2026006', '0091234506', 'Eka Safitri', 'P', 'X.2', '085611110006', 'Aktif'),
  ('2026007', '0091234507', 'Fajar Hidayatullah', 'L', 'X.3', '085611110007', 'Aktif'),
  ('2026008', '0091234508', 'Gita Purnama Sari', 'P', 'X.3', '085611110008', 'Aktif'),
  ('2026009', '0091234509', 'Hafidz Ramadhan', 'L', 'X.3', '085611110009', 'Aktif'),
  ('2025001', '0081234510', 'Farah Diba Khairunnisa', 'P', 'XI.1', '085611110010', 'Aktif'),
  ('2025002', '0081234511', 'Ilham Saputra', 'L', 'XI.1', '085611110011', 'Aktif'),
  ('2025003', '0081234512', 'Jihan Maulida', 'P', 'XI.1', '085611110012', 'Aktif'),
  ('2025004', '0081234513', 'Nadia Rahmawati', 'P', 'XI.2', '085611110013', 'Aktif'),
  ('2025005', '0081234514', 'Rafi Akbar Pratama', 'L', 'XI.2', '085611110014', 'Aktif'),
  ('2025006', '0081234515', 'Siti Aisyah Azzahra', 'P', 'XI.2', '085611110015', 'Aktif'),
  ('2025007', '0081234516', 'Dimas Fajar Nugroho', 'L', 'XI.3', '085611110016', 'Aktif'),
  ('2025008', '0081234517', 'Salma Nur Azizah', 'P', 'XI.3', '085611110017', 'Aktif'),
  ('2025009', '0081234518', 'Taufik Hidayat', 'L', 'XI.3', '085611110018', 'Aktif'),
  ('2024001', '0071234519', 'Khalid Al-Walid', 'L', 'XII.1', '085611110019', 'Aktif'),
  ('2024002', '0071234520', 'Laila Nurjannah', 'P', 'XII.1', '085611110020', 'Aktif'),
  ('2024003', '0071234521', 'Muhammad Rayhan', 'L', 'XII.1', '085611110021', 'Aktif'),
  ('2024004', '0071234522', 'Zahra Amelia Putri', 'P', 'XII.2', '085611110022', 'Aktif'),
  ('2024005', '0071234523', 'Bagus Setiawan', 'L', 'XII.2', '085611110023', 'Aktif'),
  ('2024006', '0071234524', 'Hanifah Khoirunnisa', 'P', 'XII.2', '085611110024', 'Aktif'),
  ('2024007', '0071234525', 'Rizky Maulana', 'L', 'XII.3', '085611110025', 'Aktif'),
  ('2024008', '0071234526', 'Syakila Rahma', 'P', 'XII.3', '085611110026', 'Aktif'),
  ('2024009', '0071234527', 'Yusuf Mansuruddin', 'L', 'XII.3', '085611110027', 'Aktif')
) as v(nis, nisn, nama, jk, nama_kelas, no_hp, status)
join public.kelas k on k.nama_kelas = v.nama_kelas
on conflict (nis) do update set
  kelas_id = excluded.kelas_id,
  nama = excluded.nama,
  status = excluded.status;

-- 7. Seed 216 Blok Jadwal KBM Resmi TP 2026/2027 (setiap blok = 2 JP, total 432 JP)
insert into public.jadwal (hari, jam, kelas_id, mapel, guru_nama, ruang)
select v.hari, v.jam, k.id, v.mapel, v.guru_nama, v.ruang
from (values
  ('Senin', '07.45–08.50', 'X.1', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. X.1'),
  ('Senin', '07.45–08.50', 'X.2', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. X.2'),
  ('Senin', '07.45–08.50', 'X.3', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Senin', '07.45–08.50', 'XI.1', 'Sosiologi', 'Tri Wahyuni, S.Pd.', 'R. XI.1'),
  ('Senin', '07.45–08.50', 'XI.2', 'Muhadatsah', 'M. Hasan Albanna, S.H.', 'R. XI.2'),
  ('Senin', '07.45–08.50', 'XI.3', 'Kitabah', 'M. As''ad Mahmud, Lc.', 'R. XI.3'),
  ('Senin', '07.45–08.50', 'XII.1', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. XII.1'),
  ('Senin', '07.45–08.50', 'XII.2', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. XII.2'),
  ('Senin', '07.45–08.50', 'XII.3', 'Ilmu Tafsir', 'Mohammad Wildan Fanani, Lc.', 'R. XII.3'),
  ('Senin', '08.50–09.55', 'X.1', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. X.1'),
  ('Senin', '08.50–09.55', 'X.2', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. X.2'),
  ('Senin', '08.50–09.55', 'X.3', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. X.3'),
  ('Senin', '08.50–09.55', 'XI.1', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XI.1'),
  ('Senin', '08.50–09.55', 'XI.2', 'Kitabah', 'M. As''ad Mahmud, Lc.', 'R. XI.2'),
  ('Senin', '08.50–09.55', 'XI.3', 'Akidah Akhlak', 'Nashih Ulwan Ardhana, S.Pd.', 'R. XI.3'),
  ('Senin', '08.50–09.55', 'XII.1', 'Ilmu Tafsir', 'Mohammad Wildan Fanani, Lc.', 'R. XII.1'),
  ('Senin', '08.50–09.55', 'XII.2', 'Biologi', 'Khusnul Hakim, S.Pd.', 'Lab IPA'),
  ('Senin', '08.50–09.55', 'XII.3', 'Informatika', 'Eko Supriyanto, S.T., S.Pd.', 'Lab Komputer'),
  ('Senin', '10.10–11.15', 'X.1', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. X.1'),
  ('Senin', '10.10–11.15', 'X.2', 'Bahasa Inggris', 'Kurnia Rahmawati, S.Pd.', 'R. X.2'),
  ('Senin', '10.10–11.15', 'X.3', 'P. Pancasila', 'Muna Sausan Salsabila, S.Pd.', 'R. X.3'),
  ('Senin', '10.10–11.15', 'XI.1', 'Muhadatsah', 'M. Hasan Albanna, S.H.', 'R. XI.1'),
  ('Senin', '10.10–11.15', 'XI.2', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XI.2'),
  ('Senin', '10.10–11.15', 'XI.3', 'Sosiologi', 'Tri Wahyuni, S.Pd.', 'R. XI.3'),
  ('Senin', '10.10–11.15', 'XII.1', 'Informatika', 'Eko Supriyanto, S.T., S.Pd.', 'Lab Komputer'),
  ('Senin', '10.10–11.15', 'XII.2', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. XII.2'),
  ('Senin', '10.10–11.15', 'XII.3', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XII.3'),
  ('Senin', '11.15–12.20', 'X.1', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. X.1'),
  ('Senin', '11.15–12.20', 'X.2', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. X.2'),
  ('Senin', '11.15–12.20', 'X.3', 'IPS', 'Tri Wahyuni, S.Pd.', 'R. X.3'),
  ('Senin', '11.15–12.20', 'XI.1', 'Ilmu Tafsir', 'Mohammad Wildan Fanani, Lc.', 'R. XI.1'),
  ('Senin', '11.15–12.20', 'XI.2', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Senin', '11.15–12.20', 'XI.3', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.3'),
  ('Senin', '11.15–12.20', 'XII.1', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XII.1'),
  ('Senin', '11.15–12.20', 'XII.2', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. XII.2'),
  ('Senin', '11.15–12.20', 'XII.3', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. XII.3'),
  ('Senin', '12.50–13.55', 'X.1', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. X.1'),
  ('Senin', '12.50–13.55', 'X.2', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. X.2'),
  ('Senin', '12.50–13.55', 'X.3', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. X.3'),
  ('Senin', '12.50–13.55', 'XI.1', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Senin', '12.50–13.55', 'XI.2', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.2'),
  ('Senin', '12.50–13.55', 'XI.3', 'Muhadatsah', 'M. Hasan Albanna, S.H.', 'R. XI.3'),
  ('Senin', '12.50–13.55', 'XII.1', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XII.1'),
  ('Senin', '12.50–13.55', 'XII.2', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XII.2'),
  ('Senin', '12.50–13.55', 'XII.3', 'Akidah Akhlak', 'Nashih Ulwan Ardhana, S.Pd.', 'R. XII.3'),
  ('Selasa', '07.45–08.50', 'X.1', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Selasa', '07.45–08.50', 'X.2', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Selasa', '07.45–08.50', 'X.3', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. X.3'),
  ('Selasa', '07.45–08.50', 'XI.1', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XI.1'),
  ('Selasa', '07.45–08.50', 'XI.2', 'Sosiologi', 'Tri Wahyuni, S.Pd.', 'R. XI.2'),
  ('Selasa', '07.45–08.50', 'XI.3', 'Ilmu Tafsir', 'Mohammad Wildan Fanani, Lc.', 'R. XI.3'),
  ('Selasa', '07.45–08.50', 'XII.1', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XII.1'),
  ('Selasa', '07.45–08.50', 'XII.2', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XII.2'),
  ('Selasa', '07.45–08.50', 'XII.3', 'Muhadatsah', 'M. Hasan Albanna, S.H.', 'R. XII.3'),
  ('Selasa', '08.50–09.55', 'X.1', 'P. Pancasila', 'Muna Sausan Salsabila, S.Pd.', 'R. X.1'),
  ('Selasa', '08.50–09.55', 'X.2', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Selasa', '08.50–09.55', 'X.3', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. X.3'),
  ('Selasa', '08.50–09.55', 'XI.1', 'Akidah Akhlak', 'Nashih Ulwan Ardhana, S.Pd.', 'R. XI.1'),
  ('Selasa', '08.50–09.55', 'XI.2', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Selasa', '08.50–09.55', 'XI.3', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. XI.3'),
  ('Selasa', '08.50–09.55', 'XII.1', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XII.1'),
  ('Selasa', '08.50–09.55', 'XII.2', 'Qiroah', 'Dr. Purwoko, M.Pd.', 'R. XII.2'),
  ('Selasa', '08.50–09.55', 'XII.3', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. XII.3'),
  ('Selasa', '10.10–11.15', 'X.1', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Selasa', '10.10–11.15', 'X.2', 'Nahwu', 'M. Hasan Albanna, S.H.', 'R. X.2'),
  ('Selasa', '10.10–11.15', 'X.3', 'Muhadatsah', 'Syifa Nur Ikhfatul K., Lc.', 'R. X.3'),
  ('Selasa', '10.10–11.15', 'XI.1', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. XI.1'),
  ('Selasa', '10.10–11.15', 'XI.2', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. XI.2'),
  ('Selasa', '10.10–11.15', 'XI.3', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. XI.3'),
  ('Selasa', '10.10–11.15', 'XII.1', 'Istima''', 'Faizah Muntazhamah, Lc.', 'R. XII.1'),
  ('Selasa', '10.10–11.15', 'XII.2', 'Ekonomi', 'Tri Wahyuni, S.Pd.', 'R. XII.2'),
  ('Selasa', '10.10–11.15', 'XII.3', 'Qiroah', 'Dr. Purwoko, M.Pd.', 'R. XII.3'),
  ('Selasa', '11.15–12.20', 'X.1', 'Bahasa Inggris', 'Kurnia Rahmawati, S.Pd.', 'R. X.1'),
  ('Selasa', '11.15–12.20', 'X.2', 'Muhadatsah', 'Syifa Nur Ikhfatul K., Lc.', 'R. X.2'),
  ('Selasa', '11.15–12.20', 'X.3', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Selasa', '11.15–12.20', 'XI.1', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. XI.1'),
  ('Selasa', '11.15–12.20', 'XI.2', 'Ilmu Tafsir', 'Mohammad Wildan Fanani, Lc.', 'R. XI.2'),
  ('Selasa', '11.15–12.20', 'XI.3', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XI.3'),
  ('Selasa', '11.15–12.20', 'XII.1', 'Qiroah', 'Dr. Purwoko, M.Pd.', 'R. XII.1'),
  ('Selasa', '11.15–12.20', 'XII.2', 'Akidah Akhlak', 'Nashih Ulwan Ardhana, S.Pd.', 'R. XII.2'),
  ('Selasa', '11.15–12.20', 'XII.3', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XII.3'),
  ('Selasa', '12.50–13.55', 'X.1', 'Muhadatsah', 'Syifa Nur Ikhfatul K., Lc.', 'R. X.1'),
  ('Selasa', '12.50–13.55', 'X.2', 'Qiroah', 'Mohammad Wildan Fanani, Lc.', 'R. X.2'),
  ('Selasa', '12.50–13.55', 'X.3', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. X.3'),
  ('Selasa', '12.50–13.55', 'XI.1', 'Bahasa Inggris', 'Kurnia Rahmawati, S.Pd.', 'R. XI.1'),
  ('Selasa', '12.50–13.55', 'XI.2', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XI.2'),
  ('Selasa', '12.50–13.55', 'XI.3', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XI.3'),
  ('Selasa', '12.50–13.55', 'XII.1', 'Muhadatsah', 'M. Hasan Albanna, S.H.', 'R. XII.1'),
  ('Selasa', '12.50–13.55', 'XII.2', 'Informatika', 'Eko Supriyanto, S.T., S.Pd.', 'Lab Komputer'),
  ('Selasa', '12.50–13.55', 'XII.3', 'Ekonomi', 'Tri Wahyuni, S.Pd.', 'R. XII.3'),
  ('Rabu', '07.45–08.50', 'X.1', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. X.1'),
  ('Rabu', '07.45–08.50', 'X.2', 'Bahasa Inggris', 'Kurnia Rahmawati, S.Pd.', 'R. X.2'),
  ('Rabu', '07.45–08.50', 'X.3', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. X.3'),
  ('Rabu', '07.45–08.50', 'XI.1', 'Kitabah', 'M. As''ad Mahmud, Lc.', 'R. XI.1'),
  ('Rabu', '07.45–08.50', 'XI.2', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Rabu', '07.45–08.50', 'XI.3', 'Ekonomi', 'Tri Wahyuni, S.Pd.', 'R. XI.3'),
  ('Rabu', '07.45–08.50', 'XII.1', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. XII.1'),
  ('Rabu', '07.30–09.00', 'XII.2', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XII.2'),
  ('Rabu', '07.30–09.00', 'XII.3', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XII.3'),
  ('Rabu', '08.50–09.55', 'X.1', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. X.1'),
  ('Rabu', '08.50–09.55', 'X.2', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Rabu', '08.50–09.55', 'X.3', 'Akidah Akhlak', 'Siti Muawanah, S.Pd.I.', 'R. X.3'),
  ('Rabu', '08.50–09.55', 'XI.1', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XI.1'),
  ('Rabu', '08.50–09.55', 'XI.2', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. XI.2'),
  ('Rabu', '08.50–09.55', 'XI.3', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Rabu', '08.50–09.55', 'XII.1', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XII.1'),
  ('Rabu', '08.50–09.55', 'XII.2', 'Muhadatsah', 'M. Hasan Albanna, S.H.', 'R. XII.2'),
  ('Rabu', '08.50–09.55', 'XII.3', 'Kitabah', 'M. As''ad Mahmud, Lc.', 'R. XII.3'),
  ('Rabu', '10.10–11.15', 'X.1', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. X.1'),
  ('Rabu', '10.10–11.15', 'X.2', 'Kitabah', 'M. Hasan Albanna, S.H.', 'R. X.2'),
  ('Rabu', '10.10–11.15', 'X.3', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Rabu', '10.10–11.15', 'XI.1', 'Ekonomi', 'Tri Wahyuni, S.Pd.', 'R. XI.1'),
  ('Rabu', '10.10–11.15', 'XI.2', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. XI.2'),
  ('Rabu', '10.10–11.15', 'XI.3', 'Ilmu Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XI.3'),
  ('Rabu', '10.10–11.15', 'XII.1', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. XII.1'),
  ('Rabu', '10.10–11.15', 'XII.2', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XII.2'),
  ('Rabu', '10.10–11.15', 'XII.3', 'Ushul Fiqh', 'Mohammad Wildan Fanani, Lc.', 'R. XII.3'),
  ('Rabu', '11.15–12.20', 'X.1', 'IPS', 'Muna Sausan Salsabila, S.Pd.', 'R. X.1'),
  ('Rabu', '11.15–12.20', 'X.2', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. X.2'),
  ('Rabu', '11.15–12.20', 'X.3', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. X.3'),
  ('Rabu', '11.15–12.20', 'XI.1', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XI.1'),
  ('Rabu', '11.15–12.20', 'XI.2', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XI.2'),
  ('Rabu', '11.15–12.20', 'XI.3', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Rabu', '11.15–12.20', 'XII.1', 'Ushul Fiqh', 'Mohammad Wildan Fanani, Lc.', 'R. XII.1'),
  ('Rabu', '11.15–12.20', 'XII.2', 'Kimia', 'Afifah Nur Chamidah, S.Pd.', 'Lab IPA'),
  ('Rabu', '11.15–12.20', 'XII.3', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XII.3'),
  ('Rabu', '12.50–13.55', 'X.1', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Rabu', '12.50–13.55', 'X.2', 'IPS', 'Tri Wahyuni, S.Pd.', 'R. X.2'),
  ('Rabu', '12.50–13.55', 'X.3', 'Nahwu', 'M. Hasan Albanna, S.H.', 'R. X.3'),
  ('Rabu', '12.50–13.55', 'XI.1', 'Bahasa Inggris', 'Kurnia Rahmawati, S.Pd.', 'R. XI.1'),
  ('Rabu', '12.50–13.55', 'XI.2', 'Akidah Akhlak', 'Nashih Ulwan Ardhana, S.Pd.', 'R. XI.2'),
  ('Rabu', '12.50–13.55', 'XI.3', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XI.3'),
  ('Rabu', '12.50–13.55', 'XII.1', 'Informatika', 'Eko Supriyanto, S.T., S.Pd.', 'Lab Komputer'),
  ('Rabu', '12.50–13.55', 'XII.2', 'Istima''', 'Faizah Muntazhamah, Lc.', 'R. XII.2'),
  ('Rabu', '12.50–13.55', 'XII.3', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. XII.3'),
  ('Kamis', '07.45–08.50', 'X.1', 'Qiroah', 'Mohammad Wildan Fanani, Lc.', 'R. X.1'),
  ('Kamis', '07.45–08.50', 'X.2', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. X.2'),
  ('Kamis', '07.45–08.50', 'X.3', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. X.3'),
  ('Kamis', '07.45–08.50', 'XI.1', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Kamis', '07.45–08.50', 'XI.2', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. XI.2'),
  ('Kamis', '07.45–08.50', 'XI.3', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.3'),
  ('Kamis', '07.45–08.50', 'XII.1', 'Akidah Akhlak', 'Nashih Ulwan Ardhana, S.Pd.', 'R. XII.1'),
  ('Kamis', '07.45–08.50', 'XII.2', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XII.2'),
  ('Kamis', '07.45–08.50', 'XII.3', 'Istima''', 'Faizah Muntazhamah, Lc.', 'R. XII.3'),
  ('Kamis', '08.50–09.55', 'X.1', 'Kitabah', 'M. Hasan Albanna, S.H.', 'R. X.1'),
  ('Kamis', '08.50–09.55', 'X.2', 'Muhadatsah', 'Syifa Nur Ikhfatul K., Lc.', 'R. X.2'),
  ('Kamis', '08.50–09.55', 'X.3', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. X.3'),
  ('Kamis', '08.50–09.55', 'XI.1', 'Ushul Fiqh', 'Mohammad Wildan Fanani, Lc.', 'R. XI.1'),
  ('Kamis', '08.50–09.55', 'XI.2', 'Ilmu Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XI.2'),
  ('Kamis', '08.50–09.55', 'XI.3', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Kamis', '08.50–09.55', 'XII.1', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Kamis', '08.50–09.55', 'XII.2', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. XII.2'),
  ('Kamis', '08.50–09.55', 'XII.3', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XII.3'),
  ('Kamis', '10.10–11.15', 'X.1', 'IPS', 'Muna Sausan Salsabila, S.Pd.', 'R. X.1'),
  ('Kamis', '10.10–11.15', 'X.2', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. X.2'),
  ('Kamis', '10.10–11.15', 'X.3', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. X.3'),
  ('Kamis', '10.10–11.15', 'XI.1', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. XI.1'),
  ('Kamis', '10.10–11.15', 'XI.2', 'Ushul Fiqh', 'Mohammad Wildan Fanani, Lc.', 'R. XI.2'),
  ('Kamis', '10.10–11.15', 'XI.3', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. XI.3'),
  ('Kamis', '10.10–11.15', 'XII.1', 'Ekonomi', 'Tri Wahyuni, S.Pd.', 'R. XII.1'),
  ('Kamis', '10.10–11.15', 'XII.2', 'Informatika', 'Eko Supriyanto, S.T., S.Pd.', 'Lab Komputer'),
  ('Kamis', '10.10–11.15', 'XII.3', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XII.3'),
  ('Kamis', '11.15–12.20', 'X.1', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. X.1'),
  ('Kamis', '11.15–12.20', 'X.2', 'P. Pancasila', 'Muna Sausan Salsabila, S.Pd.', 'R. X.2'),
  ('Kamis', '11.15–12.20', 'X.3', 'Muhadatsah', 'Syifa Nur Ikhfatul K., Lc.', 'R. X.3'),
  ('Kamis', '11.15–12.20', 'XI.1', 'Qiroah', 'Sahroni, S.Pd.I., M.Pd.', 'R. XI.1'),
  ('Kamis', '11.15–12.20', 'XI.2', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.2'),
  ('Kamis', '11.15–12.20', 'XI.3', 'Ushul Fiqh', 'Mohammad Wildan Fanani, Lc.', 'R. XI.3'),
  ('Kamis', '11.15–12.20', 'XII.1', 'Ilmu Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XII.1'),
  ('Kamis', '11.15–12.20', 'XII.2', 'Fisika', 'Afifah Nur Chamidah, S.Pd.', 'Lab IPA'),
  ('Kamis', '11.15–12.20', 'XII.3', 'Informatika', 'Eko Supriyanto, S.T., S.Pd.', 'Lab Komputer'),
  ('Kamis', '12.50–13.55', 'X.1', 'Muhadatsah', 'Syifa Nur Ikhfatul K., Lc.', 'R. X.1'),
  ('Kamis', '12.50–13.55', 'X.2', 'Akidah Akhlak', 'Siti Muawanah, S.Pd.I.', 'R. X.2'),
  ('Kamis', '12.50–13.55', 'X.3', 'Kitabah', 'M. Hasan Albanna, S.H.', 'R. X.3'),
  ('Kamis', '12.50–13.55', 'XI.1', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. XI.1'),
  ('Kamis', '12.50–13.55', 'XI.2', 'Ekonomi', 'Tri Wahyuni, S.Pd.', 'R. XI.2'),
  ('Kamis', '12.50–13.55', 'XI.3', 'Qiroah', 'Sahroni, S.Pd.I., M.Pd.', 'R. XI.3'),
  ('Kamis', '12.50–13.55', 'XII.1', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. XII.1'),
  ('Kamis', '12.50–13.55', 'XII.2', 'Bahasa Inggris', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XII.2'),
  ('Kamis', '12.50–13.55', 'XII.3', 'Ilmu Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XII.3'),
  ('Jumat', '07.45–08.50', 'X.1', 'Nahwu', 'Lutfi Chakim, Lc., M.Pd.', 'R. X.1'),
  ('Jumat', '07.45–08.50', 'X.2', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. X.2'),
  ('Jumat', '07.45–08.50', 'X.3', 'Qiroah', 'Mohammad Wildan Fanani, Lc.', 'R. X.3'),
  ('Jumat', '07.45–08.50', 'XI.1', 'Ilmu Hadis', 'Muhamad Sodikin, S.Ag.', 'R. XI.1'),
  ('Jumat', '07.45–08.50', 'XI.2', 'B. Inggris Lanjut', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.2'),
  ('Jumat', '07.45–08.50', 'XI.3', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XI.3'),
  ('Jumat', '07.45–08.50', 'XII.1', 'Kitabah', 'M. As''ad Mahmud, Lc.', 'R. XII.1'),
  ('Jumat', '07.45–08.50', 'XII.2', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Jumat', '07.45–08.50', 'XII.3', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. XII.3'),
  ('Jumat', '08.50–09.55', 'X.1', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. X.1'),
  ('Jumat', '08.50–09.55', 'X.2', 'IPS', 'Tri Wahyuni, S.Pd.', 'R. X.2'),
  ('Jumat', '08.50–09.55', 'X.3', 'Nahwu', 'M. Hasan Albanna, S.H.', 'R. X.3'),
  ('Jumat', '08.50–09.55', 'XI.1', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. XI.1'),
  ('Jumat', '08.50–09.55', 'XI.2', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XI.2'),
  ('Jumat', '08.50–09.55', 'XI.3', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. XI.3'),
  ('Jumat', '08.50–09.55', 'XII.1', 'Bahasa Indonesia', 'Arifaturrohmaniah, S.Pd.', 'R. XII.1'),
  ('Jumat', '08.50–09.55', 'XII.2', 'Kitabah', 'M. As''ad Mahmud, Lc.', 'R. XII.2'),
  ('Jumat', '08.50–09.55', 'XII.3', 'Penjasorkes', 'Eko Supriyanto, S.T., S.Pd.', 'Lapangan'),
  ('Jumat', '10.10–11.15', 'X.1', 'Akidah Akhlak', 'Siti Muawanah, S.Pd.I.', 'R. X.1'),
  ('Jumat', '10.10–11.15', 'X.2', 'Nahwu', 'M. Hasan Albanna, S.H.', 'R. X.2'),
  ('Jumat', '10.10–11.15', 'X.3', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. X.3'),
  ('Jumat', '10.10–11.15', 'XI.1', 'Informatika', 'Danu Iqbal Maulana, S.Kom.', 'Lab Komputer'),
  ('Jumat', '10.10–11.15', 'XI.2', 'Qiroah', 'Sahroni, S.Pd.I., M.Pd.', 'R. XI.2'),
  ('Jumat', '10.10–11.15', 'XI.3', 'B. Inggris Lanjut', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.3'),
  ('Jumat', '10.10–11.15', 'XII.1', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. XII.1'),
  ('Jumat', '10.00–11.30', 'XII.2', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XII.2'),
  ('Jumat', '10.00–11.30', 'XII.3', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XII.3'),
  ('Sabtu', '07.45–08.50', 'X.1', 'Bahasa Inggris', 'Kurnia Rahmawati, S.Pd.', 'R. X.1'),
  ('Sabtu', '07.45–08.50', 'X.2', 'Qur''an Hadis', 'Muhamad Sodikin, S.Ag.', 'R. X.2'),
  ('Sabtu', '07.45–08.50', 'X.3', 'IPS', 'Tri Wahyuni, S.Pd.', 'R. X.3'),
  ('Sabtu', '07.45–08.50', 'XI.1', 'B. Inggris Lanjut', 'Anis Cholisatul Masruroh, S.Pd.I.', 'R. XI.1'),
  ('Sabtu', '07.45–08.50', 'XI.2', 'Prakarya', 'Muna Sausan Salsabila, S.Pd.', 'R. XI.2'),
  ('Sabtu', '07.45–08.50', 'XI.3', 'Shorof', 'Wiwin Prihati, S.Pd.I.', 'R. XI.3'),
  ('Sabtu', '07.45–08.50', 'XII.1', 'Matematika', 'Khodiq Nur Rokhim, S.Pd.', 'R. XII.1'),
  ('Sabtu', '07.45–08.50', 'XII.2', 'Fikih', 'Faizah Muntazhamah, Lc.', 'R. XII.2'),
  ('Sabtu', '07.45–08.50', 'XII.3', 'SKI', 'Sahroni, S.Pd.I., M.Pd.', 'R. XII.3')
) as v(hari, jam, nama_kelas, mapel, guru_nama, ruang)
join public.kelas k on k.nama_kelas = v.nama_kelas;

-- 8. Seed contoh presensi hari ini untuk X.1 dan XII.1 (XI.1 sengaja dibiarkan kosong untuk uji Kondisi A & B)
insert into public.absensi (tanggal, siswa_id, kelas_id, status, keterangan)
select (timezone('Asia/Jakarta', now()))::date, s.id, s.kelas_id, v.status, v.keterangan
from (values
  ('2026001', 'Hadir', ''),
  ('2026002', 'Hadir', ''),
  ('2026003', 'Izin', 'Lomba MTQ Kabupaten'),
  ('2024001', 'Hadir', ''),
  ('2024002', 'Hadir', ''),
  ('2024003', 'Sakit', 'Demam (surat dokter)')
) as v(nis, status, keterangan)
join public.siswa s on s.nis = v.nis
on conflict (tanggal, siswa_id) do nothing;
