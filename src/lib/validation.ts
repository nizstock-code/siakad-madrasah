import { z } from 'zod';

const ROLE_ENUM = z.enum([
  'admin',
  'kepsek',
  'waka_kurikulum',
  'waka_kesiswaan',
  'wali_kelas',
  'guru',
]);

export const siswaSchema = z.object({
  nis: z.string().trim().min(1, 'NIS wajib diisi').max(30),
  nisn: z.string().trim().max(20).optional().or(z.literal('')),
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  jk: z.enum(['L', 'P']),
  kelas_id: z.number().int().positive('Pilih kelas terlebih dahulu').nullable(),
  no_hp: z.string().trim().max(25).optional().or(z.literal('')),
  status: z.enum(['Aktif', 'Lulus', 'Pindah', 'Nonaktif']),
});

export const guruSchema = z.object({
  nip: z.string().trim().max(30).optional().or(z.literal('')),
  nama: z.string().trim().min(2, 'Nama guru wajib diisi').max(120),
  mapel: z.string().trim().min(2, 'Mata pelajaran wajib diisi').max(80),
  jabatan: z.string().trim().min(1).max(80),
  no_hp: z.string().trim().max(25).optional().or(z.literal('')),
  status: z.enum(['Aktif', 'Cuti', 'Pensiun', 'Nonaktif']),
});

export const kelasSchema = z.object({
  nama_kelas: z.string().trim().min(2, 'Nama kelas wajib diisi').max(40),
  tingkat: z.enum(['X', 'XI', 'XII']),
  jurusan: z.enum(['Umum', 'IPA', 'IPS', 'Keagamaan']),
  wali_kelas: z.string().trim().max(120),
  kapasitas: z.number().int().min(1, 'Minimal 1 siswa').max(60, 'Maksimal 60 siswa'),
});

export const jadwalSchema = z.object({
  hari: z.enum(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']),
  jam: z.string().trim().min(3, 'Jam pelajaran wajib diisi').max(40),
  kelas_id: z.number().int().positive('Pilih kelas'),
  mapel: z.string().trim().min(2, 'Mata pelajaran wajib diisi').max(80),
  guru_nama: z.string().trim().min(2, 'Nama guru wajib diisi').max(120),
  ruang: z.string().trim().max(40),
});

export const jurnalSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid'),
  jadwal_id: z.number().int().positive().nullable(),
  guru_id: z.number().int().positive().nullable(),
  guru_nama: z.string().trim().min(2, 'Nama guru wajib diisi').max(120),
  kelas_id: z.number().int().positive('Pilih kelas'),
  mapel: z.string().trim().min(2, 'Mata pelajaran wajib diisi').max(80),
  jam_ke: z.string().trim().min(1, 'Jam pelajaran wajib diisi').max(40),
  materi: z.string().trim().min(3, 'Materi pokok minimal 3 karakter').max(500),
  metode: z.string().trim().max(300).optional().default(''),
  catatan: z.string().trim().max(500),
  status_guru: z.enum(['Hadir', 'Izin', 'Sakit', 'Tugas Luar', 'Digantikan']),
  siswa_tidak_hadir: z.string().trim().max(400),
});

export const nilaiLmItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  kode: z.string().trim().min(1).max(20),
  nama: z.string().trim().min(1).max(120),
  nilai: z.number().min(0).max(100).nullable(),
});

export const nilaiSchema = z.object({
  siswa_id: z.number().int().positive('Pilih siswa'),
  mapel: z.string().trim().min(2, 'Pilih mata pelajaran'),
  semester: z.enum(['Ganjil', 'Genap']),
  tugas: z.number().min(0).max(100).default(0),
  uts: z.number().min(0).max(100).default(0),
  uas: z.number().min(0).max(100).default(0),
  nilai_lm: z.array(nilaiLmItemSchema).optional(),
  nilai_sas: z.number().min(0).max(100).nullable().optional(),
  nilai_akhir: z.number().min(0).max(100).optional(),
  catatan_wali: z.string().trim().max(300),
});

export const kesiswaanSchema = z.object({
  siswa_id: z.number().int().positive('Pilih siswa'),
  jenis: z.enum(['Prestasi', 'Pelanggaran']),
  kategori: z.string().trim().min(2),
  poin: z.number().int().min(1, 'Poin minimal 1').max(500),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid'),
  keterangan: z.string().trim().min(3, 'Keterangan wajib diisi').max(400),
  status_verifikasi: z.enum(['Menunggu', 'Terverifikasi', 'Ditolak']).default('Terverifikasi'),
});

export const pengumumanSchema = z.object({
  judul: z.string().trim().min(3, 'Judul minimal 3 karakter').max(150),
  kategori: z.enum(['Akademik', 'Ujian', 'Rapat', 'Libur', 'Umum']),
  isi: z.string().trim().min(5, 'Isi pengumuman wajib diisi').max(2000),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid'),
});

export const kalenderSchema = z
  .object({
    judul: z.string().trim().min(3, 'Judul agenda minimal 3 karakter').max(160),
    tanggal_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai tidak valid'),
    tanggal_selesai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal selesai tidak valid'),
    kategori: z.enum([
      'Kegiatan Madrasah',
      'Ujian / PTS / PAS',
      'Hari Libur',
      'Rapat / Agenda Guru',
    ]),
    warna: z.enum(['hijau', 'kuning', 'merah', 'biru']),
    keterangan: z.string().trim().max(500).default(''),
  })
  .refine((d) => d.tanggal_selesai >= d.tanggal_mulai, {
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai',
    path: ['tanggal_selesai'],
  });

export const pengaturanSchema = z.object({
  nama_madrasah: z.string().trim().min(3, 'Nama madrasah wajib diisi').max(120),
  nsm: z.string().trim().max(30),
  npsn: z.string().trim().max(30),
  logo_url: z.string().trim().max(4000000).optional().or(z.literal('')),
  logo_login_url: z.string().trim().max(4000000).optional().or(z.literal('')),
  logo_utama_url: z.string().trim().max(4000000).optional().or(z.literal('')),
  favicon_url: z.string().trim().max(4000000).optional().or(z.literal('')),
  tema_default: z.enum(['classic-madrasah', 'liquid-glass', 'dark-glass']).default('classic-madrasah'),
  izinkan_ganti_tema: z.boolean().default(true),
  app_title: z.string().trim().min(2, 'Judul tab browser wajib diisi').max(160),
  app_header_name: z.string().trim().min(2, 'Nama aplikasi / header wajib diisi').max(80),
  login_subtitle: z.string().trim().max(200).default('Masuk ke Portal Akademik MA Nurul Islam Tengaran'),
  login_watermark: z.string().trim().max(160).default('Dibuat oleh MA Nurul Islam Tengaran'),
  tahun_ajaran: z.string().trim().regex(/^\d{4}\/\d{4}$/, 'Gunakan format YYYY/YYYY (contoh: 2026/2027)'),
  semester_aktif: z.enum(['Ganjil', 'Genap']),
  nama_kepala: z.string().trim().min(2, 'Nama kepala madrasah wajib diisi').max(120),
  nip_kepala: z.string().trim().max(35),
  alamat: z.string().trim().max(250),
});

export const penggunaCreateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(120),
  email: z.string().trim().email('Format email tidak valid').max(160),
  username: z.string().trim().max(50).optional().or(z.literal('')),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  roles: z.array(ROLE_ENUM).min(1, 'Pilih minimal 1 peran untuk akun ini'),
  guru_id: z.number().int().positive().nullable(),
  kelas_binaan: z.string().trim().max(40),
  mapel_ampu: z.string().trim().max(80),
  is_active: z.boolean(),
});

export const penggunaUpdateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  email: z.string().trim().email('Format email tidak valid').max(160).optional(),
  username: z.string().trim().max(50).optional().or(z.literal('')),
  password: z
    .string()
    .refine((v) => v === '' || v.length >= 6, 'Password baru minimal 6 karakter')
    .optional(),
  roles: z.array(ROLE_ENUM).min(1, 'Pilih minimal 1 peran untuk akun ini'),
  guru_id: z.number().int().positive().nullable(),
  kelas_binaan: z.string().trim().max(40),
  mapel_ampu: z.string().trim().max(80),
  is_active: z.boolean(),
});

export const profileSelfUpdateSchema = z
  .object({
    gelar_depan: z.string().trim().max(30, 'Gelar depan maksimal 30 karakter'),
    nama_inti: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100),
    gelar_belakang: z.string().trim().max(45, 'Gelar belakang maksimal 45 karakter'),
    nip: z.string().trim().max(35, 'NIP/NUPTK maksimal 35 karakter'),
    email: z.string().trim().email('Format email tidak valid').max(160),
    no_hp: z.string().trim().max(25, 'No. HP/WhatsApp maksimal 25 karakter'),
    alamat: z.string().trim().max(300, 'Alamat maksimal 300 karakter'),
    avatar_url: z.string().trim().max(500000).optional().or(z.literal('')),
    password: z
      .string()
      .refine((v) => v === '' || v.length >= 6, 'Kata sandi baru minimal 6 karakter')
      .optional(),
    confirm_password: z.string().optional(),
  })
  .refine((data) => !data.password || data.password === data.confirm_password, {
    message: 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru',
    path: ['confirm_password'],
  });

