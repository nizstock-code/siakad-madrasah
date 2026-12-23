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
  | 'jadwal'
  | 'absensi'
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
  | 'nilai'
  | 'kesiswaan'
  | 'pengumuman'
  | 'pengguna'
  | 'pengaturan';

export type Semester = 'Ganjil' | 'Genap';
export type Tingkat = 'X' | 'XI' | 'XII';
export type Jurusan = 'IPA' | 'IPS' | 'Keagamaan';
export type JenisKelamin = 'L' | 'P';
export type StatusSiswa = 'Aktif' | 'Lulus' | 'Pindah' | 'Nonaktif';
export type StatusGuru = 'Aktif' | 'Cuti' | 'Pensiun' | 'Nonaktif';
export type Hari = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';
export type StatusAbsensi = 'Hadir' | 'Sakit' | 'Izin' | 'Alpha';
export type JenisKesiswaan = 'Prestasi' | 'Pelanggaran';
export type KategoriPengumuman = 'Akademik' | 'Ujian' | 'Rapat' | 'Libur' | 'Umum';

export interface Pengaturan {
  id: number;
  nama_madrasah: string;
  nsm: string;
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
  role: RoleKey;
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

export interface Nilai {
  id: number;
  siswa_id: number;
  mapel: string;
  semester: Semester;
  tugas: number;
  uts: number;
  uas: number;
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

export interface AcademicDataState {
  pengaturan: Pengaturan;
  pengguna: Pengguna[];
  kelas: Kelas[];
  guru: Guru[];
  siswa: Siswa[];
  jadwal: Jadwal[];
  absensi: Absensi[];
  nilai: Nilai[];
  kesiswaan: Kesiswaan[];
  pengumuman: Pengumuman[];
}

export type DomainTable =
  | 'pengaturan'
  | 'pengguna'
  | 'kelas'
  | 'guru'
  | 'siswa'
  | 'jadwal'
  | 'absensi'
  | 'nilai'
  | 'kesiswaan'
  | 'pengumuman';
