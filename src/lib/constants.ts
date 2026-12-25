import type {
  EditableModule,
  Hari,
  KategoriPengumuman,
  MenuKey,
  Pengaturan,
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
    label: 'Kepala Sekolah',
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
  jurnal: { label: 'Jurnal Mengajar', icon: 'book-open' },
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

export const DEFAULT_PENGATURAN: Pengaturan = {
  id: 1,
  nama_madrasah: import.meta.env.VITE_SCHOOL_NAME || 'MA Nurul Islam Tengaran',
  nsm: '131234040001',
  npsn: '',
  logo_url: '',
  tahun_ajaran: import.meta.env.VITE_TAHUN_AJARAN || '2026/2027',
  semester_aktif: import.meta.env.VITE_SEMESTER === 'Genap' ? 'Genap' : 'Ganjil',
  nama_kepala: 'Nurhadi Susilo, M.Pd.',
  nip_kepala: '19750812 200501 1 003',
  alamat:
    'Jl. Salatiga–Solo Km 8, Kaligandu, RT 11/RW 03, Klero (Karangduren), Kec. Tengaran, Kabupaten Semarang, Jawa Tengah 50775',
};
