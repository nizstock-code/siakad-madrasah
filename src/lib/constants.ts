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
      absensi: false,
      jurnal: true,
      absensi_guru: true,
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
    menus: [
      'dashboard',
      'siswa',
      'absensi',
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
      jurnal: false,
      absensi_guru: true,
      nilai: false,
      kesiswaan: true,
      pengumuman: true,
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
      'siswa',
      'jadwal',
      'absensi',
      'jurnal',
      'absensi_guru',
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
      absensi_guru: true,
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
    menus: [
      'dashboard',
      'jadwal',
      'absensi',
      'jurnal',
      'absensi_guru',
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
      absensi_guru: true,
      nilai: true,
      kesiswaan: false,
      pengumuman: false,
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
  jadwal: { label: 'Jadwal Pelajaran', icon: 'calendar-days' },
  absensi: { label: 'Absensi Siswa', icon: 'clipboard-check', hasBadge: true },
  jurnal: { label: 'Presensi & Jurnal', icon: 'book-open' },
  absensi_guru: { label: 'Absensi Guru', icon: 'user-check' },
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
    items: ['absensi', 'jurnal', 'absensi_guru', 'nilai', 'kelas'],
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
    id: 'demo-kepsek',
    username: 'm.ridwan',
    email: 'kepsek@manista.sch.id',
    nama: 'Dr. H. Muhammad Ridwan, M.Pd.I.',
    gelar_depan: 'Dr. H.',
    gelar_belakang: 'M.Pd.I.',
    nip: '197208171998031004',
    no_hp: '081228451002',
    alamat: 'Jl. Diponegoro No. 45, Salatiga, Jawa Tengah',
    avatar_url: '',
    role: 'kepsek',
    roles: ['kepsek'],
    guru_id: null,
    kelas_binaan: '',
    mapel_ampu: '',
    is_active: true,
  },
  waka_kurikulum: {
    id: 'demo-waka-kurikulum',
    username: 'siti.aminah',
    email: 'kurikulum@manista.sch.id',
    nama: 'Dra. Hj. Siti Aminah, M.Pd.',
    gelar_depan: 'Dra. Hj.',
    gelar_belakang: 'M.Pd.',
    nip: '197603222005012006',
    no_hp: '081228451003',
    alamat: 'Perum. Griya Asri Blok B-4, Tengaran, Kab. Semarang',
    avatar_url: '',
    role: 'waka_kurikulum',
    roles: ['waka_kurikulum', 'guru'],
    guru_id: 1,
    kelas_binaan: '',
    mapel_ampu: 'Matematika',
    is_active: true,
  },
  waka_kesiswaan: {
    id: 'demo-waka-kesiswaan',
    username: 'hasan.basri',
    email: 'kesiswaan@manista.sch.id',
    nama: 'M. Hasan Basri, S.Pd.I.',
    gelar_depan: '',
    gelar_belakang: 'S.Pd.I.',
    nip: '198311092011011007',
    no_hp: '081228451004',
    alamat: 'Desa Klero RT 04/RW 02, Kec. Tengaran, Kab. Semarang',
    avatar_url: '',
    role: 'waka_kesiswaan',
    roles: ['waka_kesiswaan', 'guru'],
    guru_id: 2,
    kelas_binaan: '',
    mapel_ampu: "Al-Qur'an Hadits",
    is_active: true,
  },
  wali_kelas: {
    id: 'demo-wali-kelas',
    username: 'nurul.hidayah',
    email: 'walikelas@manista.sch.id',
    nama: 'Nurul Hidayah, S.Pd., Gr.',
    gelar_depan: '',
    gelar_belakang: 'S.Pd., Gr.',
    nip: '199106152019032011',
    no_hp: '081228451005',
    alamat: 'Desa Karangduren RT 08/RW 03, Tengaran, Kab. Semarang',
    avatar_url: '',
    role: 'wali_kelas',
    roles: ['wali_kelas', 'guru'],
    guru_id: 3,
    kelas_binaan: 'XI-MIPA 1',
    mapel_ampu: 'Biologi',
    is_active: true,
  },
  guru: {
    id: 'demo-guru',
    username: 'abdul.rahman',
    email: 'guru@manista.sch.id',
    nama: 'Abdul Rahman, S.Si.',
    gelar_depan: '',
    gelar_belakang: 'S.Si.',
    nip: '198909242015031005',
    no_hp: '081228451006',
    alamat: 'Jl. Kaligandu No. 27, Kec. Tengaran, Kab. Semarang',
    avatar_url: '',
    role: 'guru',
    roles: ['guru'],
    guru_id: 4,
    kelas_binaan: '',
    mapel_ampu: 'Fisika',
    is_active: true,
  },
};

export const DEFAULT_PENGATURAN: Pengaturan = {
  id: 1,
  nama_madrasah: import.meta.env.VITE_SCHOOL_NAME || 'MA Nurul Islam Tengaran',
  nsm: '131234040001',
  npsn: '',
  logo_url: '',
  tahun_ajaran: import.meta.env.VITE_TAHUN_AJARAN || '2026/2027',
  semester_aktif: import.meta.env.VITE_SEMESTER === 'Genap' ? 'Genap' : 'Ganjil',
  nama_kepala: 'Dr. H. Muhammad Ridwan, M.Pd.I.',
  nip_kepala: '19720817 199803 1 004',
  alamat:
    'Jl. Salatiga–Solo Km 8, Kaligandu, RT 11/RW 03, Klero (Karangduren), Kec. Tengaran, Kabupaten Semarang, Jawa Tengah 50775',
};
