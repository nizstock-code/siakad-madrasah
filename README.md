# Sistem Akademik Madrasah Aliyah (SIAKAD MA) — Multi-Role

Migrasi purwarupa `index.html` ke arsitektur modern **Vite + React + TypeScript + Tailwind CSS v4** dengan integrasi penuh **Supabase Auth**, **RBAC (6 role)**, dan **PostgreSQL Row Level Security (RLS)** untuk 10 tabel domain.

## Gaya Desain
- Soft-pastel modern dengan tipografi **Plus Jakarta Sans** (`tabular-nums` untuk NIS, NIP, tanggal, dan angka).
- Sidebar ungu melayang bergradasi (`#AA97F3` → `#846EDE`), hero banner glassmorphism, dan kartu KPI pastel.
- Responsif mobile-first dengan drawer sidebar di layar kecil dan mode cetak resmi untuk Rapor & Rekap.

## Struktur Proyek
```text
siakad-madrasah/
├── docs/prototype-index.html          # Cadangan purwarupa awal
├── supabase/
│   ├── migrations/001_initial_schema.sql  # 10 tabel, helper RBAC privat, trigger, index, GRANT & RLS
│   └── seed.sql                       # Data contoh 9 tabel + panduan aktivasi 6 akun Auth
├── src/
│   ├── components/
│   │   ├── layout/                    # AppShell, Sidebar, MobileHeader
│   │   └── ui/                        # Modal, ConfirmDialog, KpiCard, RaporModal, Toast, dll.
│   ├── context/                       # AuthContext, DataContext, ToastContext
│   ├── lib/                           # supabase.ts, constants.ts, format.ts, validation.ts
│   ├── pages/                         # 13 halaman (Login + 12 modul akademik)
│   └── types/                         # TypeScript definitions untuk 10 tabel & 6 role
├── .env.example
└── vite.config.ts
```

## 10 Tabel Supabase
1. `pengaturan` — Profil singleton madrasah (nama, NSM, tahun ajaran, semester aktif, kepala madrasah).
2. `pengguna` — Profil & role terhubung 1:1 ke `auth.users(id)` (tanpa kolom password plaintext).
3. `kelas` — Rombongan belajar (tingkat X/XI/XII, jurusan IPA/IPS/Keagamaan, wali kelas, kapasitas).
4. `guru` — Data tenaga pendidik & staf.
5. `siswa` — Data induk siswa (`NIS`, `NISN`, kelas, status).
6. `jadwal` — Jadwal KBM per hari, jam, kelas, mapel, dan ruang.
7. `absensi` — Presensi harian unik per `(tanggal, siswa_id)` dengan upsert atomik.
8. `nilai` — Nilai rapor dengan kolom `nilai_akhir` otomatis (`30% Tugas + 30% UTS + 40% UAS`).
9. `kesiswaan` — Catatan poin prestasi (`+`) & pelanggaran (`-`).
10. `pengumuman` — Informasi resmi madrasah.

## 6 Role & RBAC
| Role | Kode | Hak Akses Utama |
|---|---|---|
| TU / Admin | `admin` | Penuh seluruh 12 modul termasuk Manajemen Pengguna & Pengaturan |
| Kepala Madrasah | `kepsek` | Monitoring eksekutif (Read-Only) + kelola Pengumuman & Cetak Rekap |
| Waka Kurikulum | `waka_kurikulum` | Kelola Guru, Kelas, Jadwal, Nilai, Pengumuman, Rekap |
| Waka Kesiswaan | `waka_kesiswaan` | Kelola Siswa, Absensi, Kesiswaan & Poin, Pengumuman |
| Wali Kelas & Guru | `wali_kelas` | Terbatas pada `kelas_binaan` untuk Siswa, Absensi, Nilai, Kesiswaan & Rapor |
| Guru Mapel | `guru` | Absensi, serta Jadwal & Nilai terbatas pada `mapel_ampu` |

## Menjalankan Secara Lokal

### 1. Pasang Dependensi
```bash
npm install
```

### 2. Siapkan Supabase
1. Buat proyek baru di [Supabase](https://supabase.com/).
2. Buka **SQL Editor** dan jalankan:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/seed.sql`
3. Buka **Authentication → Users → Add User** (centang *Auto Confirm User*) untuk membuat akun pengguna (mis. `admin@macendekia.sch.id`, `kepsek@macendekia.sch.id`, dst.).
4. Jalankan perintah `UPDATE public.pengguna ...` di bagian bawah `supabase/seed.sql` untuk menetapkan role masing-masing akun.

### 3. Atur Environment Variable
Salin `.env.example` menjadi `.env.local` lalu isi URL dan key publik proyek Supabase Anda:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```
> **Penting:** Jangan pernah menaruh `service_role` / secret key di variabel `VITE_*` atau di repositori Git.

### 4. Jalankan Aplikasi
```bash
npm run dev
```

## Perintah Tersedia
- `npm run dev` — Menjalankan server pengembangan Vite.
- `npm run typecheck` — Pemeriksaan tipe TypeScript.
- `npm run build` — Typecheck + build produksi ke folder `dist/`.
- `npm run preview` — Pratinjau hasil build produksi.
