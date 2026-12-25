import { DEFAULT_PENGATURAN } from './constants';
import { getTodayISO } from './format';
import type { AcademicDataState, Pengguna } from '../types/database';

const DATA_KEY = 'siakad-ma-demo-data-v2';
const SESSION_KEY = 'siakad-ma-demo-user-id';

export function buildDemoSeed(): AcademicDataState {
  const today = getTodayISO();
  return {
    pengaturan: { ...DEFAULT_PENGATURAN },
    pengguna: [
      {
        id: 'demo-admin',
        username: 'admin',
        email: 'admin@manista.sch.id',
        nama: 'Administrator TU',
        role: 'admin',
        roles: ['admin'],
        guru_id: null,
        kelas_binaan: '',
        mapel_ampu: '',
        is_active: true,
      },
      {
        id: 'demo-kepsek',
        username: 'kepsek',
        email: 'kepsek@manista.sch.id',
        nama: 'Nurhadi Susilo, M.Pd.',
        role: 'kepsek',
        roles: ['kepsek'],
        guru_id: null,
        kelas_binaan: '',
        mapel_ampu: '',
        is_active: true,
      },
      {
        id: 'demo-mahmud',
        username: 'mahmud.yunus',
        email: 'mahmud@manista.sch.id',
        nama: 'Drs. H. Mahmud Yunus, M.Pd.I',
        role: 'wali_kelas',
        roles: ['waka_kesiswaan', 'wali_kelas', 'guru'],
        guru_id: 1,
        kelas_binaan: 'X IPA 1',
        mapel_ampu: "Al-Qur'an Hadits",
        is_active: true,
      },
      {
        id: 'demo-siti',
        username: 'siti.aminah',
        email: 'siti@manista.sch.id',
        nama: 'Siti Aminah, S.Si., M.Pd.',
        role: 'waka_kurikulum',
        roles: ['waka_kurikulum', 'wali_kelas', 'guru'],
        guru_id: 2,
        kelas_binaan: 'XII IPA 1',
        mapel_ampu: 'Matematika',
        is_active: true,
      },
      {
        id: 'demo-rizqi',
        username: 'm.rizqi',
        email: 'rizqi@manista.sch.id',
        nama: 'Muhammad Rizqi, S.Pd.',
        role: 'guru',
        roles: ['guru'],
        guru_id: 3,
        kelas_binaan: '',
        mapel_ampu: 'Fisika',
        is_active: true,
      },
      {
        id: 'demo-hidayah',
        username: 'nur.hidayah',
        email: 'hidayah@manista.sch.id',
        nama: 'Nur Hidayah, S.Pd.',
        role: 'wali_kelas',
        roles: ['wali_kelas', 'guru'],
        guru_id: 4,
        kelas_binaan: 'XI IPS 1',
        mapel_ampu: 'Ekonomi',
        is_active: true,
      },
      {
        id: 'demo-abdurrahman',
        username: 'abdurrahman',
        email: 'abdurrahman@manista.sch.id',
        nama: 'Ust. Abdurrahman, Lc., M.A.',
        role: 'guru',
        roles: ['guru'],
        guru_id: 5,
        kelas_binaan: '',
        mapel_ampu: 'Bahasa Arab',
        is_active: true,
      },
      {
        id: 'demo-dewi',
        username: 'dewi.kartika',
        email: 'dewi@manista.sch.id',
        nama: 'Dewi Kartika Sari, M.Pd.',
        role: 'guru',
        roles: ['guru'],
        guru_id: 6,
        kelas_binaan: '',
        mapel_ampu: 'Biologi',
        is_active: true,
      },
    ],
    kelas: [
      { id: 1, nama_kelas: 'X IPA 1', tingkat: 'X', jurusan: 'IPA', wali_kelas: 'Drs. H. Mahmud Yunus, M.Pd.I', kapasitas: 32, is_active: true },
      { id: 2, nama_kelas: 'XI IPS 1', tingkat: 'XI', jurusan: 'IPS', wali_kelas: 'Nur Hidayah, S.Pd.', kapasitas: 32, is_active: true },
      { id: 3, nama_kelas: 'XII IPA 1', tingkat: 'XII', jurusan: 'IPA', wali_kelas: 'Siti Aminah, S.Si., M.Pd.', kapasitas: 30, is_active: true },
    ],
    guru: [
      { id: 1, nip: '198204122009011004', nama: 'Drs. H. Mahmud Yunus, M.Pd.I', mapel: "Al-Qur'an Hadits", jabatan: 'Wali Kelas X IPA 1', no_hp: '081234567001', status: 'Aktif', is_active: true },
      { id: 2, nip: '198607192011012008', nama: 'Siti Aminah, S.Si., M.Pd.', mapel: 'Matematika', jabatan: 'Wali Kelas XII IPA 1', no_hp: '081234567002', status: 'Aktif', is_active: true },
      { id: 3, nip: '198911032015031002', nama: 'Muhammad Rizqi, S.Pd.', mapel: 'Fisika', jabatan: 'Guru Mapel', no_hp: '081234567003', status: 'Aktif', is_active: true },
      { id: 4, nip: '199002142019032005', nama: 'Nur Hidayah, S.Pd.', mapel: 'Ekonomi', jabatan: 'Wali Kelas XI IPS 1', no_hp: '081234567004', status: 'Aktif', is_active: true },
      { id: 5, nip: '198405222014021001', nama: 'Ust. Abdurrahman, Lc., M.A.', mapel: 'Bahasa Arab', jabatan: 'Guru Mapel', no_hp: '081234567005', status: 'Aktif', is_active: true },
      { id: 6, nip: '198709102016042009', nama: 'Dewi Kartika Sari, M.Pd.', mapel: 'Biologi', jabatan: 'Kepala Lab IPA', no_hp: '081234567006', status: 'Aktif', is_active: true },
    ],
    siswa: [
      { id: 1, nis: '2026001', nisn: '0081234501', nama: 'Ahmad Zaki Al-Farizi', jk: 'L', kelas_id: 1, no_hp: '085611110001', status: 'Aktif', is_active: true },
      { id: 2, nis: '2026002', nisn: '0081234502', nama: 'Aisyah Putri Ramadhani', jk: 'P', kelas_id: 1, no_hp: '085611110002', status: 'Aktif', is_active: true },
      { id: 3, nis: '2026003', nisn: '0081234503', nama: 'Bilal Hakim Pratama', jk: 'L', kelas_id: 1, no_hp: '085611110003', status: 'Aktif', is_active: true },
      { id: 4, nis: '2025004', nisn: '0071234504', nama: 'Farah Diba Khairunnisa', jk: 'P', kelas_id: 2, no_hp: '085611110004', status: 'Aktif', is_active: true },
      { id: 5, nis: '2025005', nisn: '0071234505', nama: 'Ilham Saputra', jk: 'L', kelas_id: 2, no_hp: '085611110005', status: 'Aktif', is_active: true },
      { id: 6, nis: '2025006', nisn: '0071234506', nama: 'Jihan Maulida', jk: 'P', kelas_id: 2, no_hp: '085611110006', status: 'Aktif', is_active: true },
      { id: 7, nis: '2024007', nisn: '0061234507', nama: 'Khalid Al-Walid', jk: 'L', kelas_id: 3, no_hp: '085611110007', status: 'Aktif', is_active: true },
      { id: 8, nis: '2024008', nisn: '0061234508', nama: 'Laila Nurjannah', jk: 'P', kelas_id: 3, no_hp: '085611110008', status: 'Aktif', is_active: true },
      { id: 9, nis: '2024009', nisn: '0061234509', nama: 'Muhammad Rayhan', jk: 'L', kelas_id: 3, no_hp: '085611110009', status: 'Aktif', is_active: true },
      { id: 10, nis: '2024010', nisn: '0061234510', nama: 'Zahra Amelia Putri', jk: 'P', kelas_id: 3, no_hp: '085611110010', status: 'Aktif', is_active: true },
    ],
    jadwal: [
      { id: 1, hari: 'Senin', jam: '07.00 - 08.30', kelas_id: 3, mapel: 'Matematika', guru_nama: 'Siti Aminah, S.Si., M.Pd.', ruang: 'R. 301' },
      { id: 2, hari: 'Senin', jam: '08.30 - 10.00', kelas_id: 3, mapel: 'Fisika', guru_nama: 'Muhammad Rizqi, S.Pd.', ruang: 'Lab Fisika' },
      { id: 3, hari: 'Selasa', jam: '07.00 - 08.30', kelas_id: 1, mapel: "Al-Qur'an Hadits", guru_nama: 'Drs. H. Mahmud Yunus, M.Pd.I', ruang: 'R. 101' },
      { id: 4, hari: 'Rabu', jam: '07.00 - 08.30', kelas_id: 2, mapel: 'Ekonomi', guru_nama: 'Nur Hidayah, S.Pd.', ruang: 'R. 202' },
      { id: 5, hari: 'Kamis', jam: '08.30 - 10.00', kelas_id: 1, mapel: 'Fisika', guru_nama: 'Muhammad Rizqi, S.Pd.', ruang: 'Lab Fisika' },
      { id: 6, hari: 'Jumat', jam: '07.30 - 09.00', kelas_id: 3, mapel: 'Bahasa Arab', guru_nama: 'Ust. Abdurrahman, Lc., M.A.', ruang: 'R. 301' },
    ],
    absensi: [
      { id: 1, tanggal: today, siswa_id: 1, kelas_id: 1, status: 'Hadir', keterangan: '' },
      { id: 2, tanggal: today, siswa_id: 2, kelas_id: 1, status: 'Hadir', keterangan: '' },
      { id: 3, tanggal: today, siswa_id: 3, kelas_id: 1, status: 'Izin', keterangan: 'Lomba MTQ Kabupaten' },
      { id: 4, tanggal: today, siswa_id: 4, kelas_id: 2, status: 'Hadir', keterangan: '' },
      { id: 5, tanggal: today, siswa_id: 5, kelas_id: 2, status: 'Alpha', keterangan: 'Belum ada keterangan' },
      { id: 6, tanggal: today, siswa_id: 7, kelas_id: 3, status: 'Hadir', keterangan: '' },
      { id: 7, tanggal: today, siswa_id: 8, kelas_id: 3, status: 'Hadir', keterangan: '' },
      { id: 8, tanggal: today, siswa_id: 9, kelas_id: 3, status: 'Sakit', keterangan: 'Demam (surat dokter)' },
      { id: 9, tanggal: today, siswa_id: 10, kelas_id: 3, status: 'Hadir', keterangan: '' },
    ],
    jurnal_mengajar: [
      {
        id: 1,
        tanggal: today,
        jadwal_id: 1,
        guru_id: 2,
        guru_nama: 'Siti Aminah, S.Si., M.Pd.',
        kelas_id: 3,
        mapel: 'Matematika',
        jam_ke: '07.00 - 08.30',
        materi: 'Integral Tentu & Aplikasi Luas Daerah',
        catatan: 'Diskusi kelompok berjalan aktif dan kondusif.',
        status_guru: 'Hadir',
        siswa_tidak_hadir: 'Muhammad Rayhan (Sakit)',
      },
      {
        id: 2,
        tanggal: today,
        jadwal_id: 2,
        guru_id: 3,
        guru_nama: 'Muhammad Rizqi, S.Pd.',
        kelas_id: 3,
        mapel: 'Fisika',
        jam_ke: '08.30 - 10.00',
        materi: 'Induksi Elektromagnetik & Hukum Faraday',
        catatan: 'Praktikum sederhana menggunakan kumparan berhasil.',
        status_guru: 'Hadir',
        siswa_tidak_hadir: 'Muhammad Rayhan (Sakit)',
      },
    ],
    absensi_guru: [
      { id: 1, tanggal: today, guru_id: 1, jam_masuk: '06:48', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 2, tanggal: today, guru_id: 2, jam_masuk: '06:52', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 3, tanggal: today, guru_id: 3, jam_masuk: '06:55', status: 'Hadir', keterangan: 'Tepat waktu' },
      { id: 4, tanggal: today, guru_id: 4, jam_masuk: '', status: 'Dinas Luar', keterangan: 'MGMP Ekonomi Kabupaten' },
      { id: 5, tanggal: today, guru_id: 5, jam_masuk: '07:02', status: 'Hadir', keterangan: '' },
      { id: 6, tanggal: today, guru_id: 6, jam_masuk: '', status: 'Izin', keterangan: 'Keperluan keluarga' },
    ],
    nilai: [
      { id: 1, siswa_id: 7, mapel: 'Matematika', semester: 'Ganjil', tugas: 90, uts: 88, uas: 92, nilai_akhir: 90.2, catatan_wali: 'Sangat tekun dan aktif membantu teman.' },
      { id: 2, siswa_id: 8, mapel: 'Matematika', semester: 'Ganjil', tugas: 95, uts: 92, uas: 96, nilai_akhir: 94.5, catatan_wali: 'Prestasi akademik sangat membanggakan.' },
      { id: 3, siswa_id: 9, mapel: 'Matematika', semester: 'Ganjil', tugas: 80, uts: 78, uas: 84, nilai_akhir: 81.0, catatan_wali: 'Perlu menjaga kesehatan dan konsistensi belajar.' },
      { id: 4, siswa_id: 10, mapel: 'Matematika', semester: 'Ganjil', tugas: 88, uts: 86, uas: 90, nilai_akhir: 88.2, catatan_wali: 'Meningkat pesat di semester ini.' },
      { id: 5, siswa_id: 7, mapel: 'Fisika', semester: 'Ganjil', tugas: 86, uts: 84, uas: 88, nilai_akhir: 86.2, catatan_wali: '' },
      { id: 6, siswa_id: 8, mapel: 'Fisika', semester: 'Ganjil', tugas: 92, uts: 90, uas: 94, nilai_akhir: 92.2, catatan_wali: '' },
      { id: 7, siswa_id: 1, mapel: 'Fisika', semester: 'Ganjil', tugas: 84, uts: 80, uas: 85, nilai_akhir: 83.2, catatan_wali: '' },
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
