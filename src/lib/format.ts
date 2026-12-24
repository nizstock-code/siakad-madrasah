const TIMEZONE = 'Asia/Jakarta';

/** Mengembalikan tanggal hari ini format YYYY-MM-DD dalam zona waktu WIB (Asia/Jakarta). */
export function getTodayISO(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/** Format tanggal YYYY-MM-DD menjadi "23 Des 2026". */
export function formatTanggalIndo(iso: string | null | undefined): string {
  if (!iso) return '-';
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const parts = String(iso).slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) return iso;
  return `${day} ${bulan[monthIdx]} ${parts[0]}`;
}

/** Mengembalikan nama hari Indonesia (Senin-Sabtu) dari tanggal ISO WIB. Minggu mengembalikan null. */
export function getHariFromISO(iso: string): 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | null {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00+07:00`);
  const map: Record<number, 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu'> = {
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
  };
  return map[d.getDay()] ?? null;
}

/** Membandingkan apakah dua rentang jam pelajaran (contoh "07.00 - 08.30") saling bertumpuk. */
export function isJamOverlap(a: string, b: string): boolean {
  const parse = (raw: string): [number, number] | null => {
    const matches = raw.replace(/:/g, '.').match(/(\d{1,2})\.(\d{2})/g);
    if (!matches || matches.length < 2) return null;
    const toMin = (t: string) => {
      const [h, m] = t.split('.').map(Number);
      return h * 60 + m;
    };
    const start = toMin(matches[0]);
    const end = toMin(matches[1]);
    return end > start ? [start, end] : null;
  };
  const ra = parse(a);
  const rb = parse(b);
  if (!ra || !rb) {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }
  return ra[0] < rb[1] && rb[0] < ra[1];
}

export function calcNilaiAkhir(tugas: number, uts: number, uas: number): number {
  const t = Number(tugas) || 0;
  const u1 = Number(uts) || 0;
  const u2 = Number(uas) || 0;
  return Math.round((t * 0.3 + u1 * 0.3 + u2 * 0.4) * 100) / 100;
}

export function getPredikat(nilai: number | string | null | undefined): string {
  const v = Number(nilai);
  if (nilai === null || nilai === undefined || Number.isNaN(v)) return '-';
  if (v >= 90) return 'A';
  if (v >= 80) return 'B';
  if (v >= 70) return 'C';
  return 'D';
}

export function getPredikatBadgeClass(predikat: string): string {
  switch (predikat) {
    case 'A':
      return 'bg-[#E6FAF2] text-[#059669]';
    case 'B':
      return 'bg-[#EFEAFF] text-[#6D58C8]';
    case 'C':
      return 'bg-[#FFF5D9] text-[#B45309]';
    case 'D':
      return 'bg-[#FFEBE5] text-[#E11D48]';
    default:
      return 'bg-[#F3F4FA] text-[#6E6D86]';
  }
}

export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Mitigasi CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function mapAuthErrorMessage(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak valid. Silakan periksa kembali.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email akun belum dikonfirmasi. Hubungi TU/Admin atau konfirmasi email terlebih dahulu.';
  }
  if (lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat.';
  }
  if (lower.includes('fetch') || lower.includes('network')) {
    return 'Gagal terhubung ke server Supabase. Periksa koneksi internet dan konfigurasi URL.';
  }
  return message;
}
