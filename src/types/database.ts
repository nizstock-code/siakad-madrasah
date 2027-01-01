export type RoleKey =
  | 'admin'
  | 'kepsek'
  | 'waka_kurikulum'
  | 'waka_kesiswaan'
  | 'wali_kelas'
  | 'guru';

export type MenuKey =
  | 'dashboard'
  | 'siswa'
  | 'guru'
  | 'kelas'
  | 'wali_kelas'
  | 'jadwal'
  | 'absensi'
  | 'jurnal'
  | 'absensi_guru'
  | 'nilai'
  | 'kesiswaan'
  | 'pengumuman'
  | 'rekap'
  | 'pengguna'
  | 'pengaturan';

export type EditableModule =
  | 'siswa'
  | 'guru'
  | 'kelas'
  | 'jadwal'
  | 'absensi'
  | 'jurnal'
  | 'absensi_guru'
  | 'nilai'
  | 'kesiswaan'
  | 'pengumuman'
  | 'kalender_pendidikan'
  | 'pengguna'
  | 'pengaturan';

export type Semester = 'Ganjil' | 'Genap';
export type Tingkat = 'X' | 'XI' | 'XII';
export type Jurusan = 'Umum' | 'IPA' | 'IPS' | 'Keagamaan';
export type JenisKelamin = 'L' | 'P';
export type StatusSiswa = 'Aktif' | 'Lulus' | 'Pindah' | 'Nonaktif';
export type StatusGuru = 'Aktif' | 'Cuti' | 'Pensiun' | 'Nonaktif';
export type Hari = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';
export type StatusAbsensi = 'Hadir' | 'Sakit' | 'Izin' | 'Alpha' | 'Terlambat';
export type StatusAbsensiGuru = 'Hadir' | 'Sakit' | 'Izin' | 'Dinas Luar' | 'Alpha';
export type StatusJurnalGuru = 'Hadir' | 'Izin' | 'Sakit' | 'Tugas Luar' | 'Digantikan';
export type StatusVerifikasi = 'Menunggu' | 'Terverifikasi' | 'Ditolak';
export type JenisKesiswaan = 'Prestasi' | 'Pelanggaran';
export type KategoriPengumuman = 'Akademik' | 'Ujian' | 'Rapat' | 'Libur' | 'Umum';
export type WarnaKalender = 'hijau' | 'kuning' | 'merah' | 'biru';
export type KategoriKalender =
  | 'Kegiatan Madrasah'
  | 'Ujian / PTS / PAS'
  | 'Hari Libur'
  | 'Rapat / Agenda Guru';

export type ThemeId = 'classic-madrasah' | 'liquid-glass' | 'dark-glass';

export interface Pengaturan {
  id: number;
  nama_madrasah: string;
  nsm: string;
  npsn: string;
  logo_url: string;
  logo_login_url: string;
  logo_utama_url: string;
  favicon_url: string;
  tema_default: ThemeId;
  izinkan_ganti_tema: boolean;
  app_title: string;
  app_header_name: string;
  login_subtitle: string;
  login_watermark: string;
  tahun_ajaran: string;
  semester_aktif: Semester;
  nama_kepala: string;
  nip_kepala: string;
  alamat: string;
  created_at?: string;
  updated_at?: string;
}

export interface Pengguna {
  id: string; // UUID linked 1:1 to auth.users(id)
  username: string | null;
  email: string;
  nama: string;
  gelar_depan?: string;
  gelar_belakang?: string;
  nip?: string;
  no_hp?: string;
  alamat?: string;
  avatar_url?: string;
  role: RoleKey; // Primary role (kept in sync with roles[])
  roles: RoleKey[]; // Multi-role array (e.g. ['guru', 'waka_kurikulum'])
  guru_id: number | null; // Optional FK to public.guru(id)
  kelas_binaan: string;
  mapel_ampu: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Kelas {
  id: number;
  nama_kelas: string;
  tingkat: Tingkat;
  jurusan: Jurusan;
  wali_kelas: string;
  kapasitas: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Guru {
  id: number;
  nip: string | null;
  nama: string;
  mapel: string;
  jabatan: string;
  no_hp: string;
  status: StatusGuru;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Siswa {
  id: number;
  nis: string;
  nisn: string | null;
  nama: string;
  jk: JenisKelamin;
  kelas_id: number | null;
  no_hp: string;
  status: StatusSiswa;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Jadwal {
  id: number;
  hari: Hari;
  jam: string;
  kelas_id: number;
  mapel: string;
  guru_nama: string;
  ruang: string;
  created_at?: string;
  updated_at?: string;
}

export interface Absensi {
  id: number;
  tanggal: string;
  siswa_id: number;
  kelas_id: number;
  status: StatusAbsensi;
  keterangan: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface JurnalMengajar {
  id: number;
  tanggal: string;
  jadwal_id: number | null;
  guru_id: number | null;
  guru_nama: string;
  kelas_id: number;
  mapel: string;
  jam_ke: string;
  materi: string;
  metode?: string;
  catatan: string;
  status_guru: StatusJurnalGuru;
  siswa_tidak_hadir: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AbsensiGuru {
  id: number;
  tanggal: string;
  guru_id: number;
  jam_masuk: string;
  status: StatusAbsensiGuru;
  keterangan: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface NilaiLingkupMateri {
  id: string;
  kode: string;
  nama: string;
  nilai: number | null;
}

export interface Nilai {
  id: number;
  siswa_id: number;
  mapel: string;
  semester: Semester;
  tugas: number;
  uts: number;
  uas: number;
  nilai_lm?: NilaiLingkupMateri[];
  nilai_sas?: number | null;
  nilai_akhir: number;
  catatan_wali: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Kesiswaan {
  id: number;
  siswa_id: number;
  jenis: JenisKesiswaan;
  kategori: string;
  poin: number;
  tanggal: string;
  keterangan: string;
  status_verifikasi: StatusVerifikasi;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Pengumuman {
  id: number;
  judul: string;
  isi: string;
  kategori: KategoriPengumuman;
  tanggal: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface KalenderPendidikan {
  id: number;
  tanggal_mulai: string;
  tanggal_selesai: string;
  judul: string;
  kategori: KategoriKalender | string;
  warna: WarnaKalender;
  keterangan: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AcademicDataState {
  pengaturan: Pengaturan;
  pengguna: Pengguna[];
  kelas: Kelas[];
  guru: Guru[];
  siswa: Siswa[];
  jadwal: Jadwal[];
  absensi: Absensi[];
  jurnal_mengajar: JurnalMengajar[];
  absensi_guru: AbsensiGuru[];
  nilai: Nilai[];
  kesiswaan: Kesiswaan[];
  pengumuman: Pengumuman[];
  kalender_pendidikan: KalenderPendidikan[];
}

export type DomainTable =
  | 'pengaturan'
  | 'pengguna'
  | 'kelas'
  | 'guru'
  | 'siswa'
  | 'jadwal'
  | 'absensi'
  | 'jurnal_mengajar'
  | 'absensi_guru'
  | 'nilai'
  | 'kesiswaan'
  | 'pengumuman'
  | 'kalender_pendidikan';
