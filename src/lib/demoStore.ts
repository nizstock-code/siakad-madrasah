import { DEFAULT_PENGATURAN, ROLE_DUMMY_ACCOUNTS, ROLE_PRIORITY } from './constants';
import { getTodayISO } from './format';
import type { AcademicDataState, Pengguna } from '../types/database';

const DATA_KEY = 'siakad-ma-demo-data-v4';
const SESSION_KEY = 'siakad-ma-demo-user-id';

export function buildDemoSeed(): AcademicDataState {
  const today = getTodayISO();
  const seededPengguna: Pengguna[] = ROLE_PRIORITY.map((rk) => ({
    ...ROLE_DUMMY_ACCOUNTS[rk],
    roles: [...ROLE_DUMMY_ACCOUNTS[rk].roles],
  }));

  return {
    pengaturan: { ...DEFAULT_PENGATURAN },
    pengguna: seededPengguna,
    kelas: [
      {
        id: 1,
        nama_kelas: 'X IPA 1',
        tingkat: 'X',
        jurusan: 'IPA',
        wali_kelas: 'M. Hasan Basri, S.Pd.I.',
        kapasitas: 32,
        is_active: true,
      },
      {
        id: 2,
        nama_kelas: 'XI-MIPA 1',
        tingkat: 'XI',
        jurusan: 'IPA',
        wali_kelas: 'Nurul Hidayah, S.Pd., Gr.',
        kapasitas: 32,
        is_active: true,
      },
      {
        id: 3,
        nama_kelas: 'XII IPA 1',
        tingkat: 'XII',
        jurusan: 'IPA',
        wali_kelas: 'Dra. Hj. Siti Aminah, M.Pd.',
        kapasitas: 30,
        is_active: true,
      },
    ],
    guru: [
      {
        id: 1,
        nip: '197603222005012006',
        nama: 'Dra. Hj. Siti Aminah, M.Pd.',
        mapel: 'Matematika',
        jabatan: 'Waka Kurikulum',
        no_hp: '081228451003',
        status: 'Aktif',
        is_active: true,
      },
      {
        id: 2,
        nip: '198311092011011007',
        nama: 'M. Hasan Basri, S.Pd.I.',
        mapel: "Al-Qur'an Hadits",
        jabatan: 'Waka Kesiswaan',
        no_hp: '081228451004',
        status: 'Aktif',
        is_active: true,
      },
      {
        id: 3,
        nip: '199106152019032011',
        nama: 'Nurul Hidayah, S.Pd., Gr.',
        mapel: 'Biologi',
        jabatan: 'Wali Kelas XI-MIPA 1',
        no_hp: '081228451005',
        status: 'Aktif',
        is_active: true,
      },
      {
        id: 4,
        nip: '198909242015031005',
        nama: 'Abdul Rahman, S.Si.',
        mapel: 'Fisika',
        jabatan: 'Guru Mapel',
        no_hp: '081228451006',
        status: 'Aktif',
        is_active: true,
      },
      {
        id: 5,
        nip: '198405222014021001',
        nama: 'Ust. Abdurrahman, Lc., M.A.',
        mapel: 'Bahasa Arab',
        jabatan: 'Guru Mapel',
        no_hp: '081234567005',
        status: 'Aktif',
        is_active: true,
      },
      {
        id: 6,
        nip: '198709102016042009',
        nama: 'Dewi Kartika Sari, M.Pd.',
        mapel: 'Ekonomi',
        jabatan: 'Kepala Lab IPS',
        no_hp: '081234567006',
        status: 'Aktif',
        is_active: true,
      },
    ],
    siswa: [
      { id: 1, nis: '2026001', nisn: '0081234501', nama: 'Ahmad Zaki Al-Farizi', jk: 'L', kelas_id: 1, no_hp: '085611110001', status: 'Aktif', is_active: true },
      { id: 2, nis: '2026002', nisn: '0081234502', nama: 'Aisyah Putri Ramadhani', jk: 'P', kelas_id: 1, no_hp: '085611110002', status: 'Aktif', is_active: true },
      { id: 3, nis: '2026003', nisn: '0081234503', nama: 'Bilal Hakim Pratama', jk: 'L', kelas_id: 1, no_hp: '085611110003', status: 'Aktif', is_active: true },
      { id: 4, nis: '2025004', nisn: '0071234504', nama: 'Farah Diba Khairunnisa', jk: 'P', kelas_id: 2, no_hp: '085611110004', status: 'Aktif', is_active: true },
      { id: 5, nis: '2025005', nisn: '0071234505', nama: 'Ilham Saputra', jk: 'L', kelas_id: 2, no_hp: '085611110005', status: 'Aktif', is_active: true },
      { id: 6, nis: '2025006', nisn: '0071234506', nama: 'Jihan Maulida', jk: 'P', kelas_id: 2, no_hp: '085611110006', status: 'Aktif', is_active: true },
      { id: 11, nis: '2025011', nisn: '0071234511', nama: 'Nadia Rahmawati', jk: 'P', kelas_id: 2, no_hp: '085611110011', status: 'Aktif', is_active: true },
      { id: 12, nis: '2025012', nisn: '0071234512', nama: 'Rafi Akbar Pratama', jk: 'L', kelas_id: 2, no_hp: '085611110012', status: 'Aktif', is_active: true },
      { id: 13, nis: '2025013', nisn: '0071234513', nama: 'Siti Aisyah Azzahra', jk: 'P', kelas_id: 2, no_hp: '085611110013', status: 'Aktif', is_active: true },
      { id: 14, nis: '2025014', nisn: '0071234514', nama: 'Dimas Fajar Nugroho', jk: 'L', kelas_id: 2, no_hp: '085611110014', status: 'Aktif', is_active: true },
      { id: 7, nis: '2024007', nisn: '0061234507', nama: 'Khalid Al-Walid', jk: 'L', kelas_id: 3, no_hp: '085611110007', status: 'Aktif', is_active: true },
      { id: 8, nis: '2024008', nisn: '0061234508', nama: 'Laila Nurjannah', jk: 'P', kelas_id: 3, no_hp: '085611110008', status: 'Aktif', is_active: true },
      { id: 9, nis: '2024009', nisn: '0061234509', nama: 'Muhammad Rayhan', jk: 'L', kelas_id: 3, no_hp: '085611110009', status: 'Aktif', is_active: true },
      { id: 10, nis: '2024010', nisn: '0061234510', nama: 'Zahra Amelia Putri', jk: 'P', kelas_id: 3, no_hp: '085611110010', status: 'Aktif', is_active: true },
    ],
    jadwal: [
      // Senin
      { id: 1, hari: 'Senin', jam: '07.15–08.45', kelas_id: 3, mapel: 'Matematika', guru_nama: 'Dra. Hj. Siti Aminah, M.Pd.', ruang: 'R. 301' },
      { id: 2, hari: 'Senin', jam: '08.45–10.15', kelas_id: 3, mapel: 'Fisika', guru_nama: 'Abdul Rahman, S.Si.', ruang: 'Lab Fisika' },
      { id: 3, hari: 'Senin', jam: '07.15–08.45', kelas_id: 2, mapel: 'Biologi', guru_nama: 'Nurul Hidayah, S.Pd., Gr.', ruang: 'Lab Biologi' },
      { id: 4, hari: 'Senin', jam: '10.35–12.05', kelas_id: 1, mapel: "Al-Qur'an Hadits", guru_nama: 'M. Hasan Basri, S.Pd.I.', ruang: 'R. 101' },
      // Selasa
      { id: 5, hari: 'Selasa', jam: '07.15–08.45', kelas_id: 1, mapel: 'Matematika', guru_nama: 'Dra. Hj. Siti Aminah, M.Pd.', ruang: 'R. 101' },
      { id: 6, hari: 'Selasa', jam: '08.45–10.15', kelas_id: 2, mapel: 'Fisika', guru_nama: 'Abdul Rahman, S.Si.', ruang: 'Lab Fisika' },
      { id: 7, hari: 'Selasa', jam: '10.35–12.05', kelas_id: 3, mapel: 'Bahasa Arab', guru_nama: 'Ust. Abdurrahman, Lc., M.A.', ruang: 'R. 301' },
      // Rabu
      { id: 8, hari: 'Rabu', jam: '07.15–08.45', kelas_id: 2, mapel: 'Matematika', guru_nama: 'Dra. Hj. Siti Aminah, M.Pd.', ruang: 'R. 201' },
      { id: 9, hari: 'Rabu', jam: '08.45–10.15', kelas_id: 3, mapel: "Al-Qur'an Hadits", guru_nama: 'M. Hasan Basri, S.Pd.I.', ruang: 'R. 301' },
      { id: 10, hari: 'Rabu', jam: '10.35–12.05', kelas_id: 1, mapel: 'Bahasa Arab', guru_nama: 'Ust. Abdurrahman, Lc., M.A.', ruang: 'R. 101' },
      { id: 11, hari: 'Rabu', jam: '12.45–14.15', kelas_id: 2, mapel: 'Biologi', guru_nama: 'Nurul Hidayah, S.Pd., Gr.', ruang: 'Lab Biologi' },
      // Kamis
      { id: 12, hari: 'Kamis', jam: '07.15–08.45', kelas_id: 1, mapel: 'Fisika', guru_nama: 'Abdul Rahman, S.Si.', ruang: 'Lab Fisika' },
      { id: 13, hari: 'Kamis', jam: '08.45–10.15', kelas_id: 2, mapel: 'Ekonomi', guru_nama: 'Dewi Kartika Sari, M.Pd.', ruang: 'R. 201' },
      { id: 14, hari: 'Kamis', jam: '10.35–12.05', kelas_id: 3, mapel: 'Biologi', guru_nama: 'Nurul Hidayah, S.Pd., Gr.', ruang: 'Lab Biologi' },
      // Jumat
      { id: 15, hari: 'Jumat', jam: '07.15–08.45', kelas_id: 2, mapel: "Al-Qur'an Hadits", guru_nama: 'M. Hasan Basri, S.Pd.I.', ruang: 'R. 201' },
      // Sabtu
      { id: 16, hari: 'Sabtu', jam: '08.45–10.15', kelas_id: 1, mapel: 'Ekonomi', guru_nama: 'Dewi Kartika Sari, M.Pd.', ruang: 'R. 101' },
    ],
    // Sengaja membiarkan XI-MIPA 1 (kelas_id: 2) belum diabsen hari ini agar Kondisi A & B dapat diuji langsung
    absensi: [
      { id: 1, tanggal: today, siswa_id: 1, kelas_id: 1, status: 'Hadir', keterangan: '' },
      { id: 2, tanggal: today, siswa_id: 2, kelas_id: 1, status: 'Hadir', keterangan: '' },
      { id: 3, tanggal: today, siswa_id: 3, kelas_id: 1, status: 'Izin', keterangan: 'Lomba MTQ Kabupaten' },
      { id: 4, tanggal: today, siswa_id: 7, kelas_id: 3, status: 'Hadir', keterangan: '' },
      { id: 5, tanggal: today, siswa_id: 8, kelas_id: 3, status: 'Hadir', keterangan: '' },
      { id: 6, tanggal: today, siswa_id: 9, kelas_id: 3, status: 'Sakit', keterangan: 'Demam (surat dokter)' },
      { id: 7, tanggal: today, siswa_id: 10, kelas_id: 3, status: 'Hadir', keterangan: '' },
    ],
    jurnal_mengajar: [
      {
        id: 1,
        tanggal: today,
        jadwal_id: 1,
        guru_id: 1,
        guru_nama: 'Dra. Hj. Siti Aminah, M.Pd.',
        kelas_id: 3,
        mapel: 'Matematika',
        jam_ke: '07.15–08.45',
        materi: 'Integral Tentu & Aplikasi Luas Daerah',
        metode: 'Diskusi kelompok & latihan soal terstruktur',
        catatan: 'Diskusi kelompok berjalan aktif dan kondusif.',
        status_guru: 'Hadir',
        siswa_tidak_hadir: 'Muhammad Rayhan (Sakit)',
      },
      {
        id: 2,
        tanggal: today,
        jadwal_id: 2,
        guru_id: 4,
        guru_nama: 'Abdul Rahman, S.Si.',
        kelas_id: 3,
        mapel: 'Fisika',
        jam_ke: '08.45–10.15',
        materi: 'Induksi Elektromagnetik & Hukum Faraday',
        metode: 'Praktikum laboratorium sederhana',
        catatan: 'Praktikum sederhana menggunakan kumparan berhasil.',
        status_guru: 'Hadir',
        siswa_tidak_hadir: 'Muhammad Rayhan (Sakit)',
      },
    ],
    absensi_guru: [
      { id: 1, tanggal: today, guru_id: 1, jam_masuk: '06:48', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 2, tanggal: today, guru_id: 2, jam_masuk: '06:52', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 3, tanggal: today, guru_id: 3, jam_masuk: '06:55', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 4, tanggal: today, guru_id: 4, jam_masuk: '06:58', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 5, tanggal: today, guru_id: 5, jam_masuk: '', status: 'Dinas Luar', keterangan: 'MGMP Bahasa Arab Kabupaten' },
      { id: 6, tanggal: today, guru_id: 6, jam_masuk: '', status: 'Izin', keterangan: 'Keperluan keluarga' },
    ],
    nilai: [
      { id: 1, siswa_id: 7, mapel: 'Matematika', semester: 'Ganjil', tugas: 90, uts: 88, uas: 92, nilai_akhir: 90.2, catatan_wali: 'Sangat tekun dan aktif membantu teman.' },
      { id: 2, siswa_id: 8, mapel: 'Matematika', semester: 'Ganjil', tugas: 95, uts: 92, uas: 96, nilai_akhir: 94.5, catatan_wali: 'Prestasi akademik sangat membanggakan.' },
      { id: 3, siswa_id: 9, mapel: 'Matematika', semester: 'Ganjil', tugas: 80, uts: 78, uas: 84, nilai_akhir: 81.0, catatan_wali: 'Perlu menjaga kesehatan dan konsistensi belajar.' },
      { id: 4, siswa_id: 10, mapel: 'Matematika', semester: 'Ganjil', tugas: 88, uts: 86, uas: 90, nilai_akhir: 88.2, catatan_wali: 'Meningkat pesat di semester ini.' },
      { id: 5, siswa_id: 4, mapel: 'Biologi', semester: 'Ganjil', tugas: 91, uts: 89, uas: 93, nilai_akhir: 91.2, catatan_wali: 'Aktif dalam praktikum laboratorium.' },
      { id: 6, siswa_id: 5, mapel: 'Biologi', semester: 'Ganjil', tugas: 78, uts: 76, uas: 82, nilai_akhir: 79.0, catatan_wali: 'Perlu peningkatan kehadiran dan ketepatan waktu.' },
      { id: 7, siswa_id: 6, mapel: 'Biologi', semester: 'Ganjil', tugas: 89, uts: 87, uas: 90, nilai_akhir: 88.8, catatan_wali: 'Konsisten dan teliti dalam tugas.' },
      { id: 8, siswa_id: 7, mapel: 'Fisika', semester: 'Ganjil', tugas: 86, uts: 84, uas: 88, nilai_akhir: 86.2, catatan_wali: '' },
      { id: 9, siswa_id: 8, mapel: 'Fisika', semester: 'Ganjil', tugas: 92, uts: 90, uas: 94, nilai_akhir: 92.2, catatan_wali: '' },
      { id: 10, siswa_id: 1, mapel: 'Fisika', semester: 'Ganjil', tugas: 84, uts: 80, uas: 85, nilai_akhir: 83.2, catatan_wali: '' },
    ],
    kesiswaan: [
      { id: 1, siswa_id: 8, jenis: 'Prestasi', kategori: 'Akademik', poin: 25, tanggal: today, keterangan: 'Juara 1 KSM Matematika Tingkat Provinsi', status_verifikasi: 'Terverifikasi' },
      { id: 2, siswa_id: 7, jenis: 'Prestasi', kategori: 'Keagamaan', poin: 15, tanggal: today, keterangan: 'Juara 2 Tahfidz 5 Juz Tingkat Kabupaten', status_verifikasi: 'Terverifikasi' },
      { id: 3, siswa_id: 5, jenis: 'Pelanggaran', kategori: 'Kedisiplinan', poin: -10, tanggal: today, keterangan: 'Terlambat hadir upacara bendera 2 kali', status_verifikasi: 'Menunggu' },
      { id: 4, siswa_id: 3, jenis: 'Prestasi', kategori: 'Ekstrakurikuler', poin: 10, tanggal: today, keterangan: 'Peserta Terbaik Pramuka Penegak', status_verifikasi: 'Terverifikasi' },
    ],
    pengumuman: [
      { id: 1, judul: 'Pembagian Rapor Semester Ganjil 2026/2027', isi: 'Pembagian rapor dilaksanakan hari Sabtu pukul 08.00 - 11.30 WIB di ruang kelas masing-masing bersama wali murid.', kategori: 'Akademik', tanggal: today },
      { id: 2, judul: 'Batas Akhir Input Nilai UTS & UAS', isi: 'Seluruh bapak/ibu guru diharapkan menyelesaikan input nilai rapor sebelum rapat pleno evaluasi semester.', kategori: 'Ujian', tanggal: today },
      { id: 3, judul: 'Rapat Koordinasi Wali Kelas & Kesiswaan', isi: 'Dimohon kehadiran seluruh wali kelas X, XI, dan XII di Aula Utama Madrasah pukul 13.00 WIB.', kategori: 'Rapat', tanggal: today },
    ],
  };
}

export function loadDemoData(): AcademicDataState {
  try {
    const raw = window.localStorage.getItem(DATA_KEY);
    if (!raw) {
      const seeded = buildDemoSeed();
      saveDemoData(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<AcademicDataState>;
    const seed = buildDemoSeed();
    return {
      ...seed,
      ...parsed,
      pengaturan: parsed.pengaturan ?? seed.pengaturan,
      jurnal_mengajar: parsed.jurnal_mengajar ?? seed.jurnal_mengajar,
      absensi_guru: parsed.absensi_guru ?? seed.absensi_guru,
    };
  } catch {
    return buildDemoSeed();
  }
}

export function saveDemoData(state: AcademicDataState): void {
  try {
    window.localStorage.setItem(DATA_KEY, JSON.stringify(state));
  } catch {
    // Abaikan quota error
  }
}

export function updateDemoProfile(userId: string, patch: Partial<Pengguna>): Pengguna | null {
  const state = loadDemoData();
  let updated: Pengguna | null = null;
  const nextPengguna = state.pengguna.map((u) => {
    if (u.id !== userId) return u;
    updated = { ...u, ...patch };
    return updated;
  });
  if (updated) {
    saveDemoData({ ...state, pengguna: nextPengguna });
  }
  return updated;
}

export function getDemoUserId(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setDemoUserId(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(SESSION_KEY, id);
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Abaikan
  }
}

export function getDemoProfiles(): Pengguna[] {
  return loadDemoData().pengguna;
}
