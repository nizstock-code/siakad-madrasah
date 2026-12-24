import type { EditableModule, Hari, KategoriPengumuman, MenuKey, Pengaturan, RoleKey } from '../types/database';

export const MAPEL_LIST = [
  "Al-Qur'an Hadits",
  'Akidah Akhlak',
  'Fikih',
  'SKI',
  'Bahasa Arab',
  'Matematika',
  'Bahasa Indonesia',
  'Bahasa Inggris',
  'Fisika',
  'Biologi',
  'Ekonomi',
  'Sosiologi',
] as const;

export const HARI_LIST: Hari[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const KATEGORI_KESISWAAN = [
  'Akademik',
  'Keagamaan',
  'Kedisiplinan',
  'Ekstrakurikuler',
  'Sosial',
] as const;

export const KATEGORI_PENGUMUMAN: KategoriPengumuman[] = [
  'Akademik',
  'Ujian',
  'Rapat',
  'Libur',
  'Umum',
];

export interface RoleMeta {
  label: string;
  short: string;
  color: string;
  menus: MenuKey[];
  canEdit: Record<EditableModule, boolean>;
}

export const ROLE_META: Record<RoleKey, RoleMeta> = {
  admin: {
    label: 'TU / Admin',
    short: 'Administrator Utama',
    color: 'bg-[#EFEAFF] text-[#6D58C8]',
    menus: [
      'dashboard',
      'siswa',
      'guru',
      'kelas',
      'jadwal',
      'absensi',
      'nilai',
      'kesiswaan',
      'pengumuman',
      'rekap',
      'pengguna',
      'pengaturan',
    ],
    canEdit: {
      siswa: true,
      guru: true,
      kelas: true,
      jadwal: true,
      absensi: true,
      nilai: true,
      kesiswaan: true,
      pengumuman: true,
      pengguna: true,
      pengaturan: true,
    },
  },
  kepsek: {
    label: 'Kepala Madrasah',
    short: 'Monitoring Eksekutif',
    color: 'bg-[#FFEBE5] text-[#E05A40]',
    menus: ['dashboard', 'siswa', 'guru', 'absensi', 'nilai', 'kesiswaan', 'pengumuman', 'rekap'],
    canEdit: {
      siswa: false,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: false,
      nilai: false,
      kesiswaan: false,
      pengumuman: true,
      pengguna: false,
      pengaturan: false,
    },
  },
  waka_kurikulum: {
    label: 'Waka Kurikulum',
    short: 'Akademik & Penjadwalan',
    color: 'bg-[#E7F1FF] text-[#2563EB]',
    menus: ['dashboard', 'guru', 'kelas', 'jadwal', 'nilai', 'rekap', 'pengumuman'],
    canEdit: {
      siswa: false,
      guru: true,
      kelas: true,
      jadwal: true,
      absensi: false,
      nilai: true,
      kesiswaan: false,
      pengumuman: true,
      pengguna: false,
      pengaturan: false,
    },
  },
  waka_kesiswaan: {
    label: 'Waka Kesiswaan',
    short: 'Pembinaan & Kedisiplinan',
    color: 'bg-[#FFF5D9] text-[#B45309]',
    menus: ['dashboard', 'siswa', 'absensi', 'kesiswaan', 'pengumuman'],
    canEdit: {
      siswa: true,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: true,
      nilai: false,
      kesiswaan: true,
      pengumuman: true,
      pengguna: false,
      pengaturan: false,
    },
  },
  wali_kelas: {
    label: 'Wali Kelas & Guru',
    short: 'Pembina Kelas Binaan',
    color: 'bg-[#E6FAF2] text-[#059669]',
    menus: ['dashboard', 'siswa', 'jadwal', 'absensi', 'nilai', 'kesiswaan', 'rekap'],
    canEdit: {
      siswa: false,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: true,
      nilai: true,
      kesiswaan: true,
      pengumuman: false,
      pengguna: false,
      pengaturan: false,
    },
  },
  guru: {
    label: 'Guru Mapel',
    short: 'Pengajar Mata Pelajaran',
    color: 'bg-[#F3F4FA] text-[#4B4968]',
    menus: ['dashboard', 'jadwal', 'absensi', 'nilai', 'pengumuman'],
    canEdit: {
      siswa: false,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: true,
      nilai: true,
      kesiswaan: false,
      pengumuman: false,
      pengguna: false,
      pengaturan: false,
    },
  },
};

export interface MenuDef {
  label: string;
  icon:
    | 'layout-dashboard'
    | 'users'
    | 'graduation-cap'
    | 'school'
    | 'calendar-days'
    | 'clipboard-check'
    | 'file-spreadsheet'
    | 'award'
    | 'megaphone'
    | 'printer'
    | 'user-cog'
    | 'settings';
  hasBadge?: boolean;
}

export const MENU_DEFS: Record<MenuKey, MenuDef> = {
  dashboard: { label: 'Dashboard', icon: 'layout-dashboard' },
  siswa: { label: 'Data Siswa', icon: 'users' },
  guru: { label: 'Guru & Staf', icon: 'graduation-cap' },
  kelas: { label: 'Manajemen Kelas', icon: 'school' },
  jadwal: { label: 'Jadwal Pelajaran', icon: 'calendar-days' },
  absensi: { label: 'Absensi Siswa', icon: 'clipboard-check', hasBadge: true },
  nilai: { label: 'Input Nilai & Rapor', icon: 'file-spreadsheet' },
  kesiswaan: { label: 'Poin & Prestasi', icon: 'award' },
  pengumuman: { label: 'Pengumuman', icon: 'megaphone' },
  rekap: { label: 'Rekap & Cetak Rapor', icon: 'printer' },
  pengguna: { label: 'Manajemen Pengguna', icon: 'user-cog' },
  pengaturan: { label: 'Pengaturan', icon: 'settings' },
};

export interface MenuGroup {
  label: string;
  items: MenuKey[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    label: 'MAIN',
    items: ['dashboard', 'siswa', 'guru', 'jadwal'],
  },
  {
    label: 'AKADEMIK',
    items: ['absensi', 'nilai', 'kelas'],
  },
  {
    label: 'KESISWAAN',
    items: ['kesiswaan', 'pengumuman'],
  },
  {
    label: 'LAPORAN',
    items: ['rekap', 'pengguna', 'pengaturan'],
  },
];

export const DEFAULT_PENGATURAN: Pengaturan = {
  id: 1,
  nama_madrasah: import.meta.env.VITE_SCHOOL_NAME || 'MA Cendekia Nusantara',
  nsm: '131234040001',
  tahun_ajaran: import.meta.env.VITE_TAHUN_AJARAN || '2026/2027',
  semester_aktif: (import.meta.env.VITE_SEMESTER === 'Genap' ? 'Genap' : 'Ganjil'),
  nama_kepala: 'Dr. H. Ahmad Fauzi, M.Pd.I',
  nip_kepala: '19750812 200501 1 003',
  alamat: '',
};
