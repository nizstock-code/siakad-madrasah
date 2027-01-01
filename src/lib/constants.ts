import type {
  EditableModule,
  Hari,
  KategoriPengumuman,
  MenuKey,
  Pengaturan,
  Pengguna,
  RoleKey,
} from '../types/database';

export const MAPEL_LIST = [
  'Akidah Akhlak',
  'Fikih',
  "Qur'an Hadis",
  'Ilmu Hadis',
  'SKI',
  'Ilmu Tafsir',
  'Ushul Fiqh',
  'Nahwu',
  'Shorof',
  "Istima'",
  'Qiroah',
  'Muhadatsah',
  'Kitabah',
  'Bahasa Indonesia',
  'Bahasa Inggris',
  'B. Inggris Lanjut',
  'Matematika',
  'Fisika',
  'Kimia',
  'Biologi',
  'Informatika',
  'P. Pancasila',
  'IPS',
  'Ekonomi',
  'Sosiologi',
  'Prakarya',
  'Penjasorkes',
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

export const ROLE_PRIORITY: RoleKey[] = [
  'admin',
  'kepsek',
  'waka_kurikulum',
  'waka_kesiswaan',
  'wali_kelas',
  'guru',
];

export const ALL_EDITABLE_MODULES: EditableModule[] = [
  'siswa',
  'guru',
  'kelas',
  'jadwal',
  'absensi',
  'jurnal',
  'absensi_guru',
  'nilai',
  'kesiswaan',
  'pengumuman',
  'kalender_pendidikan',
  'pengguna',
  'pengaturan',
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
    label: 'Admin / TU',
    short: 'Administrator Utama',
    color: 'bg-[#EFEAFF] text-[#6D58C8]',
    menus: [
      'dashboard',
      'siswa',
      'guru',
      'kelas',
      'wali_kelas',
      'jadwal',
      'absensi',
      'jurnal',
      'absensi_guru',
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
      jurnal: true,
      absensi_guru: true,
      nilai: true,
      kesiswaan: true,
      pengumuman: true,
      kalender_pendidikan: true,
      pengguna: true,
      pengaturan: true,
    },
  },
  kepsek: {
    label: 'Kepala Madrasah',
    short: 'Monitoring Eksekutif (Read-Only)',
    color: 'bg-[#FFEBE5] text-[#E05A40]',
    menus: [
      'dashboard',
      'siswa',
      'guru',
      'kelas',
      'jadwal',
      'absensi',
      'jurnal',
      'absensi_guru',
      'nilai',
      'kesiswaan',
      'pengumuman',
      'rekap',
    ],
    canEdit: {
      siswa: false,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: false,
      jurnal: false,
      absensi_guru: false,
      nilai: false,
      kesiswaan: false,
      pengumuman: true,
      kalender_pendidikan: false,
      pengguna: false,
      pengaturan: false,
    },
  },
  waka_kurikulum: {
    label: 'Waka Kurikulum',
    short: 'Jadwal, Mapel & Kurikulum',
    color: 'bg-[#E7F1FF] text-[#2563EB]',
    menus: [
      'dashboard',
      'guru',
      'kelas',
      'jadwal',
      'jurnal',
      'absensi_guru',
      'nilai',
      'rekap',
      'pengumuman',
    ],
    canEdit: {
      siswa: false,
      guru: true,
      kelas: true,
      jadwal: true,
      absensi: true,
      jurnal: true,
      absensi_guru: true,
      nilai: true,
      kesiswaan: false,
      pengumuman: true,
      kalender_pendidikan: true,
      pengguna: false,
      pengaturan: false,
    },
  },
  waka_kesiswaan: {
    label: 'Waka Kesiswaan',
    short: 'Pembinaan & Kedisiplinan',
    color: 'bg-[#FFF5D9] text-[#B45309]',
    menus: [
      'dashboard',
      'siswa',
      'jadwal',
      'absensi',
      'jurnal',
      'absensi_guru',
      'kesiswaan',
      'pengumuman',
    ],
    canEdit: {
      siswa: true,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: true,
      jurnal: true,
      absensi_guru: true,
      nilai: false,
      kesiswaan: true,
      pengumuman: true,
      kalender_pendidikan: false,
      pengguna: false,
      pengaturan: false,
    },
  },
  wali_kelas: {
    label: 'Wali Kelas',
    short: 'Pembina Kelas Binaan',
    color: 'bg-[#E6FAF2] text-[#059669]',
    menus: [
      'dashboard',
      'wali_kelas',
      'siswa',
      'jadwal',
      'absensi',
      'jurnal',
      'nilai',
      'kesiswaan',
      'rekap',
    ],
    canEdit: {
      siswa: false,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: true,
      jurnal: true,
      absensi_guru: false,
      nilai: true,
      kesiswaan: true,
      pengumuman: false,
      kalender_pendidikan: false,
      pengguna: false,
      pengaturan: false,
    },
  },
  guru: {
    label: 'Guru Mapel',
    short: 'Pengajar Mata Pelajaran',
    color: 'bg-[#F3F4FA] text-[#4B4968]',
    menus: [
      'dashboard',
      'jadwal',
      'absensi',
      'jurnal',
      'nilai',
      'pengumuman',
    ],
    canEdit: {
      siswa: false,
      guru: false,
      kelas: false,
      jadwal: false,
      absensi: true,
      jurnal: true,
      absensi_guru: false,
      nilai: true,
      kesiswaan: false,
      pengumuman: false,
      kalender_pendidikan: false,
      pengguna: false,
      pengaturan: false,
    },
  },
};

export function normalizeRoles(
  roles?: RoleKey[] | null,
  legacyRole?: RoleKey | null
): RoleKey[] {
  const validSet = new Set<RoleKey>(ROLE_PRIORITY);
  const picked = new Set<RoleKey>();
  if (Array.isArray(roles)) {
    roles.forEach((r) => {
      if (validSet.has(r)) picked.add(r);
    });
  }
  if (picked.size === 0 && legacyRole && validSet.has(legacyRole)) {
    picked.add(legacyRole);
  }
  if (picked.size === 0) picked.add('guru');
  return ROLE_PRIORITY.filter((r) => picked.has(r));
}

export function getPrimaryRole(roles: RoleKey[]): RoleKey {
  return ROLE_PRIORITY.find((r) => roles.includes(r)) ?? 'guru';
}

export function getCombinedMenus(roles: RoleKey[]): MenuKey[] {
  const set = new Set<MenuKey>();
  roles.forEach((r) => {
    ROLE_META[r]?.menus.forEach((m) => set.add(m));
  });
  return Array.from(set);
}

export function getCombinedCanEdit(roles: RoleKey[]): Record<EditableModule, boolean> {
  const out = {} as Record<EditableModule, boolean>;
  ALL_EDITABLE_MODULES.forEach((mod) => {
    out[mod] = roles.some((r) => Boolean(ROLE_META[r]?.canEdit[mod]));
  });
  return out;
}

export function isDualRoleAccount(roles: RoleKey[]): boolean {
  const hasTeaching = roles.includes('guru');
  const hasAdditional = roles.some((r) =>
    ['waka_kurikulum', 'waka_kesiswaan', 'wali_kelas'].includes(r)
  );
  return hasTeaching && hasAdditional;
}

export interface MenuDef {
  label: string;
  icon:
    | 'layout-dashboard'
    | 'users'
    | 'graduation-cap'
    | 'school'
    | 'book-user'
    | 'calendar-days'
    | 'clipboard-check'
    | 'book-open'
    | 'user-check'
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
  wali_kelas: { label: 'Wali Kelas', icon: 'book-user' },
  jadwal: { label: 'Jadwal Pelajaran', icon: 'calendar-days' },
  absensi: { label: 'Absensi Siswa', icon: 'clipboard-check', hasBadge: true },
  jurnal: { label: 'Jurnal dan Presensi', icon: 'book-open' },
  absensi_guru: { label: 'Rekap Kehadiran Guru', icon: 'user-check' },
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
    items: ['dashboard', 'wali_kelas', 'siswa', 'guru', 'jadwal'],
  },
  {
    label: 'AKADEMIK',
    items: ['jurnal', 'absensi', 'absensi_guru', 'nilai', 'kelas'],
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

export interface RoleGreetingConfig {
  prefix: string;
  subtitle: string;
}

export const ROLE_GREETINGS: Record<RoleKey, RoleGreetingConfig> = {
  admin: {
    prefix: 'Selamat Bertugas',
    subtitle:
      'Pusat kendali administrasi, data induk, dan konfigurasi sistem MA Nurul Islam Tengaran.',
  },
  kepsek: {
    prefix: 'Ahlan wa Sahlan',
    subtitle:
      'Pantau kedisiplinan, kinerja pembelajaran, dan progres akademik madrasah secara real-time.',
  },
  waka_kurikulum: {
    prefix: 'Selamat Berkarya',
    subtitle:
      'Kelola struktur kurikulum, jadwal pembelajaran, dan standar mutu akademik madrasah.',
  },
  waka_kesiswaan: {
    prefix: 'Selamat Mengabdi',
    subtitle:
      'Bina karakter, pantau kedisiplinan, dan kawal prestasi peserta didik hari ini.',
  },
  wali_kelas: {
    prefix: 'Selamat Bertugas',
    subtitle:
      'Dampingi perkembangan akademik, kehadiran, dan laporan belajar kelas binaan Anda.',
  },
  guru: {
    prefix: 'Selamat Mengajar',
    subtitle:
      'Siapkan pembelajaran terbaik, catat jurnal kelas, dan evaluasi capaian siswa hari ini.',
  },
};

export const ROLE_DUMMY_ACCOUNTS: Record<RoleKey, Pengguna> = {
  admin: {
    id: 'demo-admin',
    username: 'ahmad.fauzan',
    email: 'admin@manista.sch.id',
    nama: 'Ahmad Fauzan, S.Kom.',
    gelar_depan: '',
    gelar_belakang: 'S.Kom.',
    nip: '198805142014031002',
    no_hp: '081228451001',
    alamat: 'Jl. Raya Tengaran No. 18, Kec. Tengaran, Kab. Semarang',
    avatar_url: '',
    role: 'admin',
    roles: ['admin'],
    guru_id: null,
    kelas_binaan: '',
    mapel_ampu: '',
    is_active: true,
  },
  kepsek: {
    id: 'demo-guru-1',
    username: 'nurhadi.susilo',
    email: 'nurhadi.susilo@manista.sch.id',
    nama: 'Nurhadi Susilo, M.Pd.',
    gelar_depan: '',
    gelar_belakang: 'M.Pd.',
    nip: '',
    no_hp: '',
    alamat: '',
    avatar_url: '',
    role: 'kepsek',
    roles: ['kepsek'],
    guru_id: 1,
    kelas_binaan: '',
    mapel_ampu: 'Akidah Akhlak',
    is_active: true,
  },
  waka_kurikulum: {
    id: 'demo-guru-2',
    username: 'lutfi.chakim',
    email: 'lutfi.chakim@manista.sch.id',
    nama: 'Lutfi Chakim, Lc., M.Pd.',
    gelar_depan: '',
    gelar_belakang: 'Lc., M.Pd.',
    nip: '',
    no_hp: '',
    alamat: '',
    avatar_url: '',
    role: 'waka_kurikulum',
    roles: ['waka_kurikulum', 'guru'],
    guru_id: 2,
    kelas_binaan: '',
    mapel_ampu: 'Nahwu',
    is_active: true,
  },
  waka_kesiswaan: {
    id: 'demo-guru-13',
    username: 'sahroni',
    email: 'sahroni@manista.sch.id',
    nama: 'Sahroni, S.Pd.I., M.Pd.',
    gelar_depan: '',
    gelar_belakang: 'S.Pd.I., M.Pd.',
    nip: '',
    no_hp: '',
    alamat: '',
    avatar_url: '',
    role: 'waka_kesiswaan',
    roles: ['waka_kesiswaan', 'guru'],
    guru_id: 13,
    kelas_binaan: '',
    mapel_ampu: 'SKI, Qiroah',
    is_active: true,
  },
  wali_kelas: {
    id: 'demo-guru-4',
    username: 'arifaturrohmaniah',
    email: 'arifaturrohmaniah@manista.sch.id',
    nama: 'Arifaturrohmaniah, S.Pd.',
    gelar_depan: '',
    gelar_belakang: 'S.Pd.',
    nip: '',
    no_hp: '',
    alamat: '',
    avatar_url: '',
    role: 'wali_kelas',
    roles: ['wali_kelas', 'guru'],
    guru_id: 4,
    kelas_binaan: 'X.1',
    mapel_ampu: 'Bahasa Indonesia',
    is_active: true,
  },
  guru: {
    id: 'demo-guru-6',
    username: 'khodiq.rokhim',
    email: 'khodiq.rokhim@manista.sch.id',
    nama: 'Khodiq Nur Rokhim, S.Pd.',
    gelar_depan: '',
    gelar_belakang: 'S.Pd.',
    nip: '',
    no_hp: '',
    alamat: '',
    avatar_url: '',
    role: 'guru',
    roles: ['guru'],
    guru_id: 6,
    kelas_binaan: '',
    mapel_ampu: 'Matematika',
    is_active: true,
  },
};

export const DEFAULT_PENGATURAN: Pengaturan = {
  id: 1,
  nama_madrasah: import.meta.env.VITE_SCHOOL_NAME || 'MA Nurul Islam Tengaran',
  nsm: '131234040001',
  npsn: '',
  logo_url: '',
  logo_login_url: '/logo-manista.png',
  logo_utama_url: '',
  favicon_url: '/favicon.png',
  tema_default: 'classic-madrasah',
  izinkan_ganti_tema: true,
  app_title: 'SIAKAD MANISTA — MA Nurul Islam Tengaran',
  app_header_name: 'SIAKAD MANISTA',
  login_subtitle: 'Masuk ke Portal Akademik MA Nurul Islam Tengaran',
  login_watermark: 'Dibuat oleh MA Nurul Islam Tengaran',
  tahun_ajaran: import.meta.env.VITE_TAHUN_AJARAN || '2026/2027',
  semester_aktif: import.meta.env.VITE_SEMESTER === 'Genap' ? 'Genap' : 'Ganjil',
  nama_kepala: 'Nurhadi Susilo, M.Pd.',
  nip_kepala: '19720817 199803 1 004',
  alamat:
    'Jl. Salatiga–Solo Km 8, Kaligandu, RT 11/RW 03, Klero (Karangduren), Kec. Tengaran, Kabupaten Semarang, Jawa Tengah 50775',
};
