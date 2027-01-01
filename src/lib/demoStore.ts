import { DEFAULT_PENGATURAN, ROLE_DUMMY_ACCOUNTS } from './constants';
import { getTodayISO } from './format';
import {
  MASTER_GURU_2026,
  MASTER_JADWAL_2026,
  MASTER_KELAS_2026,
  MASTER_PENGGUNA_GURU_2026,
  MASTER_SISWA_2026,
} from './masterSchedule2026';
import type { AcademicDataState, Pengguna } from '../types/database';

const DATA_KEY = 'siakad-ma-demo-data-v7';
const SESSION_KEY = 'siakad-ma-demo-user-id';

export function buildDemoSeed(): AcademicDataState {
  const today = getTodayISO();
  const seededPengguna: Pengguna[] = [
    { ...ROLE_DUMMY_ACCOUNTS.admin, roles: [...ROLE_DUMMY_ACCOUNTS.admin.roles] },
    ...MASTER_PENGGUNA_GURU_2026.map((u) => ({ ...u, roles: [...u.roles] })),
  ];

  return {
    pengaturan: { ...DEFAULT_PENGATURAN },
    pengguna: seededPengguna,
    kelas: MASTER_KELAS_2026.map((k) => ({ ...k })),
    guru: MASTER_GURU_2026.map((g) => ({
      id: g.id,
      nip: g.nip,
      nama: g.nama,
      mapel: g.mapel,
      jabatan: g.jabatan,
      no_hp: g.no_hp,
      status: g.status,
      is_active: g.is_active,
    })),
    siswa: MASTER_SISWA_2026.map((s) => ({ ...s })),
    jadwal: MASTER_JADWAL_2026.map((j) => ({ ...j })),
    // Pre-fill X.1 (kelas_id: 1) dan XII.1 (kelas_id: 7); biarkan XI.1 (kelas_id: 4) kosong agar Kondisi A & B dapat diuji langsung
    absensi: [
      { id: 1, tanggal: today, siswa_id: 1, kelas_id: 1, status: 'Hadir', keterangan: '' },
      { id: 2, tanggal: today, siswa_id: 2, kelas_id: 1, status: 'Hadir', keterangan: '' },
      { id: 3, tanggal: today, siswa_id: 3, kelas_id: 1, status: 'Izin', keterangan: 'Lomba MTQ Kabupaten' },
      { id: 4, tanggal: today, siswa_id: 19, kelas_id: 7, status: 'Hadir', keterangan: '' },
      { id: 5, tanggal: today, siswa_id: 20, kelas_id: 7, status: 'Hadir', keterangan: '' },
      { id: 6, tanggal: today, siswa_id: 21, kelas_id: 7, status: 'Sakit', keterangan: 'Demam (surat dokter)' },
    ],
    jurnal_mengajar: [],
    absensi_guru: [
      { id: 1, tanggal: today, guru_id: 2, jam_masuk: '07:48', status: 'Hadir', keterangan: 'Otomatis dari Jurnal Mengajar (Nahwu)' },
      { id: 2, tanggal: today, guru_id: 4, jam_masuk: '07:52', status: 'Hadir', keterangan: 'Otomatis dari Jurnal Mengajar (Bahasa Indonesia)' },
      { id: 3, tanggal: today, guru_id: 6, jam_masuk: '07:46', status: 'Hadir', keterangan: 'Otomatis dari Jurnal Mengajar (Matematika)' },
      { id: 4, tanggal: today, guru_id: 13, jam_masuk: '07:55', status: 'Hadir', keterangan: 'Otomatis dari Jurnal Mengajar (SKI)' },
    ],
    nilai: [
      {
        id: 1,
        siswa_id: 19,
        mapel: 'Matematika',
        semester: 'Ganjil',
        tugas: 90,
        uts: 88,
        uas: 92,
        nilai_lm: [
          { id: 'lm-1', kode: 'LM 1', nama: 'Limit Fungsi', nilai: 90 },
          { id: 'lm-2', kode: 'LM 2', nama: 'Turunan Fungsi', nilai: 88 },
        ],
        nilai_sas: 92,
        nilai_akhir: 90.5,
        catatan_wali: 'Sangat tekun dan aktif membantu teman.',
      },
      {
        id: 2,
        siswa_id: 20,
        mapel: 'Matematika',
        semester: 'Ganjil',
        tugas: 95,
        uts: 92,
        uas: 96,
        nilai_lm: [
          { id: 'lm-1', kode: 'LM 1', nama: 'Limit Fungsi', nilai: 95 },
          { id: 'lm-2', kode: 'LM 2', nama: 'Turunan Fungsi', nilai: 92 },
        ],
        nilai_sas: 96,
        nilai_akhir: 94.75,
        catatan_wali: 'Prestasi akademik sangat membanggakan.',
      },
      {
        id: 3,
        siswa_id: 21,
        mapel: 'Matematika',
        semester: 'Ganjil',
        tugas: 80,
        uts: 78,
        uas: 84,
        nilai_lm: [
          { id: 'lm-1', kode: 'LM 1', nama: 'Limit Fungsi', nilai: 80 },
          { id: 'lm-2', kode: 'LM 2', nama: 'Turunan Fungsi', nilai: 78 },
        ],
        nilai_sas: 84,
        nilai_akhir: 81.5,
        catatan_wali: 'Perlu menjaga kesehatan dan konsistensi belajar.',
      },
      {
        id: 4,
        siswa_id: 1,
        mapel: 'Bahasa Indonesia',
        semester: 'Ganjil',
        tugas: 88,
        uts: 86,
        uas: 90,
        nilai_lm: [
          { id: 'lm-1', kode: 'LM 1', nama: 'Teks Laporan Hasil Observasi', nilai: 88 },
          { id: 'lm-2', kode: 'LM 2', nama: 'Teks Anekdot', nilai: 86 },
        ],
        nilai_sas: 90,
        nilai_akhir: 88.5,
        catatan_wali: '',
      },
      {
        id: 5,
        siswa_id: 2,
        mapel: 'Nahwu',
        semester: 'Ganjil',
        tugas: 92,
        uts: 90,
        uas: 94,
        nilai_lm: [
          { id: 'lm-1', kode: 'LM 1', nama: "I'rab & Tanda-tandanya", nilai: 92 },
          { id: 'lm-2', kode: 'LM 2', nama: 'Mubtada & Khabar', nilai: 90 },
        ],
        nilai_sas: 94,
        nilai_akhir: 92.5,
        catatan_wali: '',
      },
    ],
    kesiswaan: [
      { id: 1, siswa_id: 20, jenis: 'Prestasi', kategori: 'Akademik', poin: 25, tanggal: today, keterangan: 'Juara 1 KSM Matematika Tingkat Provinsi', status_verifikasi: 'Terverifikasi' },
      { id: 2, siswa_id: 19, jenis: 'Prestasi', kategori: 'Keagamaan', poin: 15, tanggal: today, keterangan: 'Juara 2 Tahfidz 5 Juz Tingkat Kabupaten', status_verifikasi: 'Terverifikasi' },
      { id: 3, siswa_id: 11, jenis: 'Pelanggaran', kategori: 'Kedisiplinan', poin: -10, tanggal: today, keterangan: 'Terlambat hadir apel pagi', status_verifikasi: 'Menunggu' },
    ],
    pengumuman: [
      { id: 1, judul: 'Pembagian Rapor Semester Ganjil 2026/2027', isi: 'Pembagian rapor dilaksanakan hari Sabtu pukul 08.00 - 11.30 WIB di ruang kelas masing-masing bersama wali murid.', kategori: 'Akademik', tanggal: today },
      { id: 2, judul: 'Batas Akhir Input Nilai UTS & UAS', isi: 'Seluruh bapak/ibu guru diharapkan menyelesaikan input nilai rapor sebelum rapat pleno evaluasi semester.', kategori: 'Ujian', tanggal: today },
      { id: 3, judul: 'Jadwal KBM Resmi TP 2026/2027 Terbit', isi: 'Jadwal pelajaran 9 rombel (X.1–XII.3) dan 24 guru telah diterbitkan. Silakan cek menu Jadwal Saya.', kategori: 'Akademik', tanggal: today },
    ],
    kalender_pendidikan: [
      { id: 1, tanggal_mulai: '2026-12-07', tanggal_selesai: '2026-12-16', judul: 'Sumatif Akhir Semester (SAS) Ganjil', kategori: 'Ujian / PTS / PAS', warna: 'kuning', keterangan: 'Pelaksanaan ujian Sumatif Akhir Semester Ganjil TP 2026/2027 seluruh kelas X, XI, dan XII.' },
      { id: 2, tanggal_mulai: '2026-12-19', tanggal_selesai: '2026-12-19', judul: 'Pembagian Rapor Semester Ganjil', kategori: 'Kegiatan Madrasah', warna: 'hijau', keterangan: 'Penyerahan Laporan Hasil Belajar (RDM) Semester Ganjil bersama wali murid di ruang kelas masing-masing.' },
      { id: 3, tanggal_mulai: '2026-12-21', tanggal_selesai: '2027-01-02', judul: 'Libur Akhir Semester Ganjil & Tahun Baru', kategori: 'Hari Libur', warna: 'merah', keterangan: 'Libur semester ganjil TP 2026/2027 dan libur nasional Tahun Baru 2027.' },
      { id: 4, tanggal_mulai: '2027-01-01', tanggal_selesai: '2027-01-01', judul: 'Libur Nasional Tahun Baru Masehi 2027', kategori: 'Hari Libur', warna: 'merah', keterangan: 'Hari Libur Nasional Tahun Baru 2027.' },
      { id: 5, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-01-04', judul: 'Hari Pertama Masuk & Apel Awal Semester Genap', kategori: 'Kegiatan Madrasah', warna: 'hijau', keterangan: 'Apel pembukaan KBM Semester Genap TP 2026/2027 pukul 07.15 WIB di lapangan utama.' },
      { id: 6, tanggal_mulai: '2027-01-05', tanggal_selesai: '2027-01-05', judul: 'Rapat Dinas & Koordinasi Perangkat Ajar Guru', kategori: 'Rapat / Agenda Guru', warna: 'biru', keterangan: 'Koordinasi program pembelajaran, jurnal KBM, dan target capaian RDM Semester Genap.' },
      { id: 7, tanggal_mulai: '2027-01-16', tanggal_selesai: '2027-01-16', judul: "Peringatan Isra Mi'raj Nabi Muhammad SAW", kategori: 'Kegiatan Madrasah', warna: 'hijau', keterangan: "Pengajian akbar dan lomba keagamaan antar rombel memperingati Isra Mi'raj." },
      { id: 8, tanggal_mulai: '2027-02-08', tanggal_selesai: '2027-02-08', judul: 'Rapat Evaluasi Bulanan Dewan Guru & Wali Kelas', kategori: 'Rapat / Agenda Guru', warna: 'biru', keterangan: 'Evaluasi presensi siswa, ketertiban jurnal mengajar, dan pembinaan wali kelas.' },
      { id: 9, tanggal_mulai: '2027-03-08', tanggal_selesai: '2027-03-15', judul: 'Penilaian Tengah Semester (PTS) Genap', kategori: 'Ujian / PTS / PAS', warna: 'kuning', keterangan: 'Pelaksanaan asesmen sumatif tengah semester genap TP 2026/2027.' },
      { id: 10, tanggal_mulai: '2027-06-07', tanggal_selesai: '2027-06-16', judul: 'Sumatif Akhir Tahun (SAT / PAT)', kategori: 'Ujian / PTS / PAS', warna: 'kuning', keterangan: 'Ujian kenaikan kelas untuk kelas X dan XI TP 2026/2027.' },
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
    const mergedPengaturan = {
      ...seed.pengaturan,
      ...(parsed.pengaturan ?? {}),
    };
    if (!mergedPengaturan.logo_utama_url && mergedPengaturan.logo_url) {
      mergedPengaturan.logo_utama_url = mergedPengaturan.logo_url;
    }
    return {
      ...seed,
      ...parsed,
      pengaturan: mergedPengaturan,
      jurnal_mengajar: parsed.jurnal_mengajar ?? seed.jurnal_mengajar,
      absensi_guru: parsed.absensi_guru ?? seed.absensi_guru,
      kalender_pendidikan: parsed.kalender_pendidikan ?? seed.kalender_pendidikan,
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
