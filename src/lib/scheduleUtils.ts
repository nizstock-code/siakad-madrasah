import { HARI_LIST } from './constants';
import { formatMinutesDot, isJamOverlap } from './format';
import { splitNamaDanGelar } from './profileHelpers';
import type { Guru, Hari, Jadwal, Pengguna } from '../types/database';

export type MapelRumpun = 'agama' | 'bahasa' | 'eksakta' | 'umum';

export interface RumpunMeta {
  key: MapelRumpun;
  label: string;
  description: string;
  cardClass: string;
  dotColor: string;
  swatchBg: string;
}

export const RUMPUN_LIST: MapelRumpun[] = ['agama', 'bahasa', 'eksakta', 'umum'];

export const RUMPUN_META: Record<MapelRumpun, RumpunMeta> = {
  agama: {
    key: 'agama',
    label: 'Agama',
    description: "Akidah Akhlak, Fikih, Qur'an Hadis, Ilmu Hadis, SKI, Ilmu Tafsir, Ushul Fiqh",
    cardClass: 'schedule-card-agama',
    dotColor: '#10b981',
    swatchBg: 'rgba(16, 185, 129, 0.24)',
  },
  bahasa: {
    key: 'bahasa',
    label: 'Bahasa',
    description: "Nahwu, Shorof, Istima', Qiroah, Muhadatsah, Kitabah, B. Indonesia, B. Inggris",
    cardClass: 'schedule-card-bahasa',
    dotColor: '#0284c7',
    swatchBg: 'rgba(14, 165, 233, 0.24)',
  },
  eksakta: {
    key: 'eksakta',
    label: 'Eksakta',
    description: 'Matematika, Fisika, Kimia, Biologi, Informatika',
    cardClass: 'schedule-card-eksakta',
    dotColor: '#d97706',
    swatchBg: 'rgba(245, 158, 11, 0.26)',
  },
  umum: {
    key: 'umum',
    label: 'Umum',
    description: 'P. Pancasila, IPS, Prakarya, Penjasorkes, Ekonomi, Sosiologi',
    cardClass: 'schedule-card-umum',
    dotColor: '#7c3aed',
    swatchBg: 'rgba(139, 92, 246, 0.22)',
  },
};

export function getMapelRumpun(mapel: string): MapelRumpun {
  const m = (mapel || '').toLowerCase();
  if (
    /akidah|aqidah|akhlak|fikih|fiqh|qur|hadis|hadit|\bski\b|sejarah kebudayaan|tafsir|ushul|tahfi|pai\b/.test(
      m
    )
  ) {
    return 'agama';
  }
  if (
    /nahwu|shorof|sharaf|istima|qiroah|qiraah|muhadatsah|kitabah|bahasa|inggris|indonesia|\barab\b|sastra/.test(
      m
    )
  ) {
    return 'bahasa';
  }
  if (/matemat|fisika|kimia|biologi|informatika|\btik\b|\bipa\b|sains|komputer/.test(m)) {
    return 'eksakta';
  }
  return 'umum';
}

export interface CanonicalSlot {
  key: string;
  label: string;
  shortLabel: string;
  jam: string;
  startMin: number;
  endMin: number;
  jp: number;
}

/** 5 Blok Jam KBM Resmi MA Nurul Islam Tengaran TP 2026/2027 (masing-masing = 2 JP). */
export const CANONICAL_SLOTS_2JP: CanonicalSlot[] = [
  {
    key: 'slot-1-2',
    label: 'Jam 1–2',
    shortLabel: 'jam 1–2',
    jam: '07.45–08.50',
    startMin: 7 * 60 + 45,
    endMin: 8 * 60 + 50,
    jp: 2,
  },
  {
    key: 'slot-3-4',
    label: 'Jam 3–4',
    shortLabel: 'jam 3–4',
    jam: '08.50–09.55',
    startMin: 8 * 60 + 50,
    endMin: 9 * 60 + 55,
    jp: 2,
  },
  {
    key: 'slot-5-6',
    label: 'Jam 5–6',
    shortLabel: 'jam 5–6',
    jam: '10.10–11.15',
    startMin: 10 * 60 + 10,
    endMin: 11 * 60 + 15,
    jp: 2,
  },
  {
    key: 'slot-7-8',
    label: 'Jam 7–8',
    shortLabel: 'jam 7–8',
    jam: '11.15–12.20',
    startMin: 11 * 60 + 15,
    endMin: 12 * 60 + 20,
    jp: 2,
  },
  {
    key: 'slot-9-10',
    label: 'Jam 9–10',
    shortLabel: 'jam 9–10',
    jam: '12.50–13.55',
    startMin: 12 * 60 + 50,
    endMin: 13 * 60 + 55,
    jp: 2,
  },
];

/** 10 slot satuan (1 JP) yang mengikuti batas istirahat resmi 2026/2027. */
export const CANONICAL_SLOTS_1JP: CanonicalSlot[] = [
  { key: 'jp-1', label: 'Jam 1', shortLabel: 'jam 1', jam: '07.45–08.17', startMin: 7 * 60 + 45, endMin: 8 * 60 + 17, jp: 1 },
  { key: 'jp-2', label: 'Jam 2', shortLabel: 'jam 2', jam: '08.17–08.50', startMin: 8 * 60 + 17, endMin: 8 * 60 + 50, jp: 1 },
  { key: 'jp-3', label: 'Jam 3', shortLabel: 'jam 3', jam: '08.50–09.22', startMin: 8 * 60 + 50, endMin: 9 * 60 + 22, jp: 1 },
  { key: 'jp-4', label: 'Jam 4', shortLabel: 'jam 4', jam: '09.22–09.55', startMin: 9 * 60 + 22, endMin: 9 * 60 + 55, jp: 1 },
  { key: 'jp-5', label: 'Jam 5', shortLabel: 'jam 5', jam: '10.10–10.42', startMin: 10 * 60 + 10, endMin: 10 * 60 + 42, jp: 1 },
  { key: 'jp-6', label: 'Jam 6', shortLabel: 'jam 6', jam: '10.42–11.15', startMin: 10 * 60 + 42, endMin: 11 * 60 + 15, jp: 1 },
  { key: 'jp-7', label: 'Jam 7', shortLabel: 'jam 7', jam: '11.15–11.47', startMin: 11 * 60 + 15, endMin: 11 * 60 + 47, jp: 1 },
  { key: 'jp-8', label: 'Jam 8', shortLabel: 'jam 8', jam: '11.47–12.20', startMin: 11 * 60 + 47, endMin: 12 * 60 + 20, jp: 1 },
  { key: 'jp-9', label: 'Jam 9', shortLabel: 'jam 9', jam: '12.50–13.22', startMin: 12 * 60 + 50, endMin: 13 * 60 + 22, jp: 1 },
  { key: 'jp-10', label: 'Jam 10', shortLabel: 'jam 10', jam: '13.22–13.55', startMin: 13 * 60 + 22, endMin: 13 * 60 + 55, jp: 1 },
];

export const PEMBIASAAN_JAM = '07.15–07.45';
export const PEMBIASAAN_BY_DAY: Record<Hari, string> = {
  Senin: 'Apel / Wali Kelas',
  Selasa: 'Duha & Inspirasi Pagi',
  Rabu: 'Duha & Inspirasi Pagi',
  Kamis: 'Duha & Inspirasi Pagi',
  Jumat: 'Duha & Inspirasi Pagi',
  Sabtu: 'Senam / Bersih Lingkungan',
};

export const ISTIRAHAT_AFTER_SLOT_2JP: Record<number, { label: string; jam: string }> = {
  1: { label: 'Istirahat 1', jam: '09.55–10.10' },
  3: { label: 'Istirahat 2', jam: '12.20–12.50' },
};

export function isSlotActiveOnDay(
  hari: Hari,
  slotIdx: number,
  mode: '2jp' | '1jp' = '2jp'
): boolean {
  if (mode === '2jp') {
    if (hari === 'Jumat') return slotIdx <= 2; // Jumat hanya sampai Jam 5–6
    if (hari === 'Sabtu') return slotIdx === 0; // Sabtu hanya Jam 1–2
    return true;
  }
  if (hari === 'Jumat') return slotIdx <= 5;
  if (hari === 'Sabtu') return slotIdx <= 1;
  return true;
}

export function isSabtuEkstrakurikuler(
  hari: Hari,
  slotIdx: number,
  mode: '2jp' | '1jp' = '2jp'
): boolean {
  if (hari !== 'Sabtu') return false;
  return mode === '2jp' ? slotIdx >= 1 : slotIdx >= 2;
}

export function parseJamRange(raw: string): [number, number] | null {
  const matches = (raw || '').replace(/:/g, '.').match(/(\d{1,2})\.(\d{2})/g);
  if (!matches || matches.length < 2) return null;
  const toMin = (t: string) => {
    const [h, m] = t.split('.').map(Number);
    return h * 60 + m;
  };
  const start = toMin(matches[0]);
  const end = toMin(matches[1]);
  return end > start ? [start, end] : null;
}

export function formatJamDisplay(jam: string): string {
  return (jam || '').replace(/\s*[-–]\s*/g, '–').replace(/:/g, '.').trim();
}

/** Setiap blok KBM resmi (65 menit maupun blok khusus Matematika 90 menit) bernilai 2 JP. */
export function estimateJpFromJam(jam: string): number {
  const range = parseJamRange(jam);
  if (!range) return 2;
  const duration = range[1] - range[0];
  if (duration < 50) return 1;
  if (duration <= 105) return 2;
  return Math.max(2, Math.round(duration / 35));
}

export function matchJadwalToSlotIndex(jam: string, mode: '2jp' | '1jp' = '2jp'): number {
  const slots = mode === '1jp' ? CANONICAL_SLOTS_1JP : CANONICAL_SLOTS_2JP;
  const range = parseJamRange(jam);
  if (!range) return 0;

  const mid = (range[0] + range[1]) / 2;
  let bestIdx = 0;
  let bestDist = Infinity;

  slots.forEach((slot, idx) => {
    const slotMid = (slot.startMin + slot.endMin) / 2;
    const dist = Math.abs(mid - slotMid);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  });

  return bestIdx;
}

export function getSlotShortLabel(jam: string): string {
  const jp = estimateJpFromJam(jam);
  if (jp === 1) {
    const idx = matchJadwalToSlotIndex(jam, '1jp');
    return CANONICAL_SLOTS_1JP[idx]?.shortLabel ?? `jam ${idx + 1}`;
  }
  const idx = matchJadwalToSlotIndex(jam, '2jp');
  return CANONICAL_SLOTS_2JP[idx]?.shortLabel ?? 'jam 1–2';
}

export function getGridSlotsForSchedules(items: Array<{ jam: string }>): CanonicalSlot[] {
  const hasSingleJp = items.some((j) => estimateJpFromJam(j.jam) === 1);
  return hasSingleJp ? CANONICAL_SLOTS_1JP : CANONICAL_SLOTS_2JP;
}

/** Mengambil jadwal milik guru/akun aktif (match guru_id -> nama lengkap/inti -> mapel_ampu). */
export function getJadwalForTeacher(
  jadwalList: Jadwal[],
  profile: Pengguna | null,
  guruList: Guru[]
): Jadwal[] {
  if (!profile) return [];

  const linkedGuru = profile.guru_id
    ? guruList.find((g) => g.id === profile.guru_id) ?? null
    : null;
  const linkedGuruName = (linkedGuru?.nama || '').toLowerCase().trim();
  const profileFullName = (profile.nama || '').toLowerCase().trim();
  const profileCoreName = splitNamaDanGelar(profile).nama_inti.toLowerCase().trim();

  const byIdentity = jadwalList.filter((j) => {
    const jGuru = (j.guru_nama || '').toLowerCase().trim();
    if (linkedGuruName && jGuru === linkedGuruName) return true;
    if (profileFullName && jGuru === profileFullName) return true;
    if (profileCoreName && profileCoreName.length >= 4 && jGuru.includes(profileCoreName)) {
      return true;
    }
    return false;
  });

  if (byIdentity.length > 0) return byIdentity;

  // Jika akun merupakan guru terhubung (guru_id ada) tapi belum punya slot (mis. 0 JP),
  // jangan tampilkan jadwal guru lain yang kebetulan mengajar mapel sama!
  if (linkedGuru) return [];

  const profileMapelList = (profile.mapel_ampu || '')
    .split(',')
    .map((m) => m.toLowerCase().trim())
    .filter(Boolean);

  if (profileMapelList.length > 0) {
    return jadwalList.filter((j) => profileMapelList.includes(j.mapel.toLowerCase().trim()));
  }

  return [];
}

/**
 * Mengecek apakah dua jadwal adalah kelas gabungan resmi yang disengaja
 * (guru sama, mapel sama, waktu persis sama — contoh Matematika khusus XII.2 & XII.3).
 */
function isIntentionalCombinedClass(
  a: Pick<Jadwal, 'hari' | 'jam' | 'kelas_id' | 'mapel' | 'guru_nama'>,
  b: Pick<Jadwal, 'hari' | 'jam' | 'kelas_id' | 'mapel' | 'guru_nama'>
): boolean {
  if (a.kelas_id === b.kelas_id) return false;
  if (a.guru_nama.trim().toLowerCase() !== b.guru_nama.trim().toLowerCase()) return false;
  if (a.mapel.trim().toLowerCase() !== b.mapel.trim().toLowerCase()) return false;
  const jamA = formatJamDisplay(a.jam);
  const jamB = formatJamDisplay(b.jam);
  return jamA === jamB && (jamA === '07.30–09.00' || jamA === '10.00–11.30');
}

/** Menghitung konflik/bentrok guru & kelas pada daftar jadwal. */
export function analyzeScheduleConflicts(
  items: Array<Pick<Jadwal, 'hari' | 'jam' | 'kelas_id' | 'mapel' | 'guru_nama'>>,
  kelasNameById?: Map<number, string>
): { conflictCount: number; conflicts: string[] } {
  const conflicts: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (a.hari !== b.hari) continue;
      if (!isJamOverlap(a.jam, b.jam)) continue;

      const kelasA = kelasNameById?.get(a.kelas_id) ?? `Kelas #${a.kelas_id}`;
      const kelasB = kelasNameById?.get(b.kelas_id) ?? `Kelas #${b.kelas_id}`;
      const guruA = a.guru_nama.trim().toLowerCase();
      const guruB = b.guru_nama.trim().toLowerCase();

      if (a.kelas_id === b.kelas_id) {
        conflicts.push(
          `Bentrok kelas ${kelasA} pada ${a.hari} (${formatJamDisplay(a.jam)}): ${a.mapel} vs ${b.mapel}`
        );
      }
      if (guruA && guruA === guruB && !isIntentionalCombinedClass(a, b)) {
        conflicts.push(
          `Bentrok guru ${a.guru_nama} pada ${a.hari} (${formatJamDisplay(a.jam)}): ${kelasA} vs ${kelasB}`
        );
      }
    }
  }
  return { conflictCount: conflicts.length, conflicts };
}

export type ScheduleDraftRow = Omit<Jadwal, 'id' | 'created_at' | 'updated_at'>;

export interface ScheduleAllocation {
  id: string;
  guru_nama: string;
  mapel: string;
  jpPerMinggu: number;
  ruang: string;
  kelasIds: number[];
}

export interface AutoScheduleParams {
  daysCount: 5 | 6;
  pattern: 'kembar_2jp' | 'satuan_1jp';
  avoidTeacherConflict: boolean;
  avoidClassConflict: boolean;
  allocations: ScheduleAllocation[];
  kelasNameById: Map<number, string>;
  seedOffset?: number;
}

export interface TeacherLoadSummary {
  guru_nama: string;
  mapelSet: string[];
  sessionCount: number;
  totalJp: number;
  days: Hari[];
}

export interface AutoScheduleResult {
  schedule: ScheduleDraftRow[];
  conflictCount: number;
  conflicts: string[];
  unplacedCount: number;
  teacherSummary: TeacherLoadSummary[];
  slotsUsed: CanonicalSlot[];
  daysUsed: Hari[];
}

interface PendingSession {
  mapel: string;
  guru_nama: string;
  kelas_id: number;
  ruang: string;
  jp: number;
  weight: number;
}

/**
 * Algoritma Auto-Scheduler anti-bentrok deterministik (tanpa API eksternal):
 * 1. Mematuhi batas jam efektif Jumat (s.d. Jam 5–6) dan Sabtu (Jam 1–2 saja).
 * 2. Urutkan sesi paling terbatas terlebih dahulu (beban guru + beban kelas tertinggi).
 * 3. Distribusikan merata lintas hari & lakukan pass repair swap 1-langkah.
 */
export function generateAutoSchedule(params: AutoScheduleParams): AutoScheduleResult {
  const {
    daysCount,
    pattern,
    avoidTeacherConflict,
    avoidClassConflict,
    allocations,
    kelasNameById,
    seedOffset = 0,
  } = params;

  const daysUsed = HARI_LIST.slice(0, daysCount);
  const mode: '2jp' | '1jp' = pattern === 'satuan_1jp' ? '1jp' : '2jp';
  const slotsUsed = mode === '1jp' ? CANONICAL_SLOTS_1JP : CANONICAL_SLOTS_2JP;
  const sessionJp = mode === '1jp' ? 1 : 2;

  const sessions: PendingSession[] = [];
  const teacherDemand = new Map<string, number>();
  const classDemand = new Map<number, number>();

  allocations.forEach((alloc) => {
    const cleanGuru = alloc.guru_nama.trim();
    const cleanMapel = alloc.mapel.trim();
    const jpTarget = Math.max(0, Math.min(20, Math.round(alloc.jpPerMinggu)));
    if (!cleanGuru || !cleanMapel || jpTarget === 0 || alloc.kelasIds.length === 0) return;

    const countPerClass = Math.max(1, Math.ceil(jpTarget / sessionJp));
    alloc.kelasIds.forEach((kelasId) => {
      for (let s = 0; s < countPerClass; s++) {
        sessions.push({
          mapel: cleanMapel,
          guru_nama: cleanGuru,
          kelas_id: kelasId,
          ruang: alloc.ruang.trim() || `R. ${kelasNameById.get(kelasId) ?? 'Kelas'}`,
          jp: sessionJp,
          weight: 0,
        });
        const tk = cleanGuru.toLowerCase();
        teacherDemand.set(tk, (teacherDemand.get(tk) ?? 0) + 1);
        classDemand.set(kelasId, (classDemand.get(kelasId) ?? 0) + 1);
      }
    });
  });

  sessions.forEach((s, idx) => {
    const jitter = ((idx + seedOffset * 7) % 5) * 0.01;
    s.weight =
      (teacherDemand.get(s.guru_nama.toLowerCase()) ?? 0) * 1.4 +
      (classDemand.get(s.kelas_id) ?? 0) +
      jitter;
  });

  sessions.sort((a, b) => b.weight - a.weight);

  interface PlacedEntry {
    session: PendingSession;
    dayIdx: number;
    slotIdx: number;
  }

  const placed: PlacedEntry[] = [];
  const unplaced: PendingSession[] = [];

  const isCellAllowed = (
    session: PendingSession,
    dayIdx: number,
    slotIdx: number,
    ignoreEntry?: PlacedEntry
  ): boolean => {
    if (!isSlotActiveOnDay(daysUsed[dayIdx], slotIdx, mode)) return false;

    const gKey = session.guru_nama.toLowerCase();
    for (const entry of placed) {
      if (ignoreEntry && entry === ignoreEntry) continue;
      if (entry.dayIdx !== dayIdx || entry.slotIdx !== slotIdx) continue;
      if (avoidClassConflict && entry.session.kelas_id === session.kelas_id) return false;
      if (avoidTeacherConflict && entry.session.guru_nama.toLowerCase() === gKey) return false;
    }
    return true;
  };

  const scoreCell = (session: PendingSession, dayIdx: number, slotIdx: number): number => {
    const gKey = session.guru_nama.toLowerCase();
    const mKey = session.mapel.toLowerCase();
    let classOnDay = 0;
    let teacherOnDay = 0;
    let sameMapelOnDay = 0;
    let slotUsageTotal = 0;

    for (const entry of placed) {
      if (entry.slotIdx === slotIdx) slotUsageTotal += 1;
      if (entry.dayIdx !== dayIdx) continue;
      if (entry.session.kelas_id === session.kelas_id) {
        classOnDay += 1;
        if (entry.session.mapel.toLowerCase() === mKey) sameMapelOnDay += 1;
      }
      if (entry.session.guru_nama.toLowerCase() === gKey) {
        teacherOnDay += 1;
      }
    }

    const tieBreak = (((dayIdx + seedOffset) * 3 + slotIdx) % daysUsed.length) * 0.05;
    return (
      sameMapelOnDay * 50 +
      classOnDay * 8 +
      teacherOnDay * 4 +
      slotIdx * 1.6 +
      slotUsageTotal * 0.3 +
      tieBreak
    );
  };

  for (const session of sessions) {
    let best: { dayIdx: number; slotIdx: number; score: number } | null = null;
    for (let d = 0; d < daysUsed.length; d++) {
      for (let sl = 0; sl < slotsUsed.length; sl++) {
        if (!isCellAllowed(session, d, sl)) continue;
        const sc = scoreCell(session, d, sl);
        if (!best || sc < best.score) {
          best = { dayIdx: d, slotIdx: sl, score: sc };
        }
      }
    }

    if (best) {
      placed.push({ session, dayIdx: best.dayIdx, slotIdx: best.slotIdx });
    } else {
      unplaced.push(session);
    }
  }

  const stillUnplaced: PendingSession[] = [];
  for (const session of unplaced) {
    let repaired = false;
    outer: for (let i = 0; i < placed.length; i++) {
      const target = placed[i];
      if (!isCellAllowed(session, target.dayIdx, target.slotIdx, target)) continue;
      for (let d = 0; d < daysUsed.length; d++) {
        for (let sl = 0; sl < slotsUsed.length; sl++) {
          if (d === target.dayIdx && sl === target.slotIdx) continue;
          if (!isCellAllowed(target.session, d, sl, target)) continue;
          const oldD = target.dayIdx;
          const oldSl = target.slotIdx;
          target.dayIdx = d;
          target.slotIdx = sl;
          placed.push({ session, dayIdx: oldD, slotIdx: oldSl });
          repaired = true;
          break outer;
        }
      }
    }
    if (!repaired) {
      stillUnplaced.push(session);
    }
  }

  placed.sort(
    (a, b) => a.dayIdx - b.dayIdx || a.slotIdx - b.slotIdx || a.session.kelas_id - b.session.kelas_id
  );

  const schedule: ScheduleDraftRow[] = placed.map((entry) => ({
    hari: daysUsed[entry.dayIdx],
    jam: slotsUsed[entry.slotIdx].jam,
    kelas_id: entry.session.kelas_id,
    mapel: entry.session.mapel,
    guru_nama: entry.session.guru_nama,
    ruang: entry.session.ruang,
  }));

  const { conflictCount, conflicts } = analyzeScheduleConflicts(schedule, kelasNameById);

  const teacherMap = new Map<
    string,
    { guru_nama: string; mapelSet: Set<string>; sessionCount: number; totalJp: number; days: Set<Hari> }
  >();
  placed.forEach((entry) => {
    const key = entry.session.guru_nama.toLowerCase();
    let rec = teacherMap.get(key);
    if (!rec) {
      rec = {
        guru_nama: entry.session.guru_nama,
        mapelSet: new Set(),
        sessionCount: 0,
        totalJp: 0,
        days: new Set(),
      };
      teacherMap.set(key, rec);
    }
    rec.mapelSet.add(entry.session.mapel);
    rec.sessionCount += 1;
    rec.totalJp += entry.session.jp;
    rec.days.add(daysUsed[entry.dayIdx]);
  });

  const teacherSummary: TeacherLoadSummary[] = Array.from(teacherMap.values())
    .map((r) => ({
      guru_nama: r.guru_nama,
      mapelSet: Array.from(r.mapelSet),
      sessionCount: r.sessionCount,
      totalJp: r.totalJp,
      days: HARI_LIST.filter((h) => r.days.has(h)),
    }))
    .sort((a, b) => b.totalJp - a.totalJp || a.guru_nama.localeCompare(b.guru_nama));

  return {
    schedule,
    conflictCount,
    conflicts,
    unplacedCount: stillUnplaced.length,
    teacherSummary,
    slotsUsed,
    daysUsed,
  };
}

export type JurnalWindowStatus = 'belum_mulai' | 'aktif' | 'terlewat' | 'hari_lain';

export interface JurnalTimeWindow {
  status: JurnalWindowStatus;
  startMin: number;
  deadlineMin: number;
  openLabel: string;
  deadlineLabel: string;
  canFill: boolean;
  isCorrectionMode: boolean;
  buttonLabel: string;
  badgeLabel: string;
}

/**
 * Mengevaluasi jendela waktu pengisian jurnal mengajar dalam WIB:
 * Hanya aktif saat `waktu_mulai <= sekarang <= waktu_mulai + 2 jam` pada hari jadwal.
 * Admin / Waka Kurikulum dapat melakukan koreksi untuk slot terlewat atau hari lain.
 */
export function getJurnalTimeWindow(
  jadwal: Pick<Jadwal, 'hari' | 'jam'>,
  todayHari: Hari | null,
  nowWibMin: number,
  allowCorrectionOverride: boolean
): JurnalTimeWindow {
  const range = parseJamRange(jadwal.jam);
  const startMin = range ? range[0] : 7 * 60 + 45;
  const deadlineMin = startMin + 120; // Batas maksimal 2 jam sejak jam mulai
  const openLabel = formatMinutesDot(startMin);
  const deadlineLabel = formatMinutesDot(deadlineMin);

  if (!todayHari || jadwal.hari !== todayHari) {
    return {
      status: 'hari_lain',
      startMin,
      deadlineMin,
      openLabel,
      deadlineLabel,
      canFill: allowCorrectionOverride,
      isCorrectionMode: allowCorrectionOverride,
      buttonLabel: allowCorrectionOverride
        ? 'Isi Koreksi (Admin/Waka)'
        : `Jadwal ${jadwal.hari}`,
      badgeLabel: 'Bukan Hari Ini',
    };
  }

  if (nowWibMin < startMin) {
    return {
      status: 'belum_mulai',
      startMin,
      deadlineMin,
      openLabel,
      deadlineLabel,
      canFill: false,
      isCorrectionMode: false,
      buttonLabel: `Belum Dimulai (Buka pkl ${openLabel})`,
      badgeLabel: `Buka pkl ${openLabel}`,
    };
  }

  if (nowWibMin <= deadlineMin) {
    return {
      status: 'aktif',
      startMin,
      deadlineMin,
      openLabel,
      deadlineLabel,
      canFill: true,
      isCorrectionMode: false,
      buttonLabel: 'Isi Jurnal Kelas',
      badgeLabel: `Buka s.d. ${deadlineLabel}`,
    };
  }

  return {
    status: 'terlewat',
    startMin,
    deadlineMin,
    openLabel,
    deadlineLabel,
    canFill: allowCorrectionOverride,
    isCorrectionMode: allowCorrectionOverride,
    buttonLabel: allowCorrectionOverride
      ? 'Koreksi Jurnal (Admin/Waka)'
      : 'Waktu Habis / Terlewat',
    badgeLabel: 'Waktu Habis',
  };
}
