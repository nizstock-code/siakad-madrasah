import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit3,
  Eye,
  Lock,
  Save,
  Search,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import {
  csvCell,
  formatMinutesDot,
  formatTanggalIndo,
  getHariFromISO,
  getNowWibMinutes,
} from '../lib/format';
import {
  formatJamDisplay,
  getJadwalForTeacher,
  getJurnalTimeWindow,
  getMapelRumpun,
  getSlotShortLabel,
  parseJamRange,
  RUMPUN_META,
} from '../lib/scheduleUtils';
import { jurnalSchema } from '../lib/validation';
import type {
  Absensi,
  Hari,
  Jadwal,
  JurnalMengajar,
  Siswa,
  StatusAbsensi,
  StatusJurnalGuru,
} from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';

interface JurnalPageProps {
  initialJadwalId?: number | null;
}

type AbsentOnlyStatus = 'Sakit' | 'Izin' | 'Alpha';

interface AbsentTagItem {
  siswa_id: number;
  status: AbsentOnlyStatus;
}

const HARI_KBM: Hari[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const STATUS_GURU_OPTIONS: StatusJurnalGuru[] = [
  'Hadir',
  'Izin',
  'Sakit',
  'Tugas Luar',
  'Digantikan',
];

const ABSENT_STATUS_META: Record<
  AbsentOnlyStatus,
  { code: 'S' | 'I' | 'A'; label: string; fullLabel: string; tagClass: string; btnClass: string }
> = {
  Sakit: {
    code: 'S',
    label: 'Sakit',
    fullLabel: 'Sakit (S)',
    tagClass: 'bg-violet-500/15 text-violet-700 border-violet-500/35',
    btnClass: 'bg-violet-600 text-white hover:bg-violet-700',
  },
  Izin: {
    code: 'I',
    label: 'Izin',
    fullLabel: 'Izin (I)',
    tagClass: 'bg-sky-500/15 text-sky-700 border-sky-500/35',
    btnClass: 'bg-sky-600 text-white hover:bg-sky-700',
  },
  Alpha: {
    code: 'A',
    label: 'Alpa',
    fullLabel: 'Alpa (A)',
    tagClass: 'bg-rose-500/15 text-rose-700 border-rose-500/35',
    btnClass: 'bg-rose-600 text-white hover:bg-rose-700',
  },
};

function deriveInitialAbsentTags(
  siswaKelas: Siswa[],
  existingAbsensiForClass: Absensi[],
  existingJurnal: JurnalMengajar | null
): AbsentTagItem[] {
  const tags: AbsentTagItem[] = [];
  const added = new Set<number>();

  siswaKelas.forEach((s) => {
    const rec = existingAbsensiForClass.find((a) => a.siswa_id === s.id);
    if (rec && (rec.status === 'Sakit' || rec.status === 'Izin' || rec.status === 'Alpha')) {
      tags.push({ siswa_id: s.id, status: rec.status });
      added.add(s.id);
    }
  });

  if (tags.length === 0 && existingJurnal?.siswa_tidak_hadir?.trim()) {
    const parts = existingJurnal.siswa_tidak_hadir
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    parts.forEach((part) => {
      const match = part.match(/^(.+?)\s*\(([^)]+)\)$/);
      const rawName = (match ? match[1] : part).trim().toLowerCase();
      const rawSt = (match ? match[2] : '').trim().toLowerCase();
      const found = siswaKelas.find((s) => s.nama.toLowerCase().trim() === rawName);
      if (found && !added.has(found.id)) {
        const st: AbsentOnlyStatus =
          rawSt.startsWith('s')
            ? 'Sakit'
            : rawSt.startsWith('i')
              ? 'Izin'
              : 'Alpha';
        tags.push({ siswa_id: found.id, status: st });
        added.add(found.id);
      }
    });
  }

  return tags;
}

interface JadwalRowItemProps {
  jadwal: Jadwal;
  kelasName: string;
  showGuruName: boolean;
  siswaKelas: Siswa[];
  existingJurnal: JurnalMengajar | null;
  existingAbsensiForClass: Absensi[];
  timeWindow: ReturnType<typeof getJurnalTimeWindow>;
  editable: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onSaveRow: (params: {
    jadwal: Jadwal;
    existingJurnal: JurnalMengajar | null;
    materi: string;
    metode: string;
    catatan: string;
    statusGuru: StatusJurnalGuru;
    absentTags: AbsentTagItem[];
    siswaKelas: Siswa[];
    existingAbsensiForClass: Absensi[];
  }) => Promise<void>;
}

function JadwalJurnalRow({
  jadwal,
  kelasName,
  showGuruName,
  siswaKelas,
  existingJurnal,
  existingAbsensiForClass,
  timeWindow,
  editable,
  isExpanded,
  onToggleExpand,
  onSaveRow,
}: JadwalRowItemProps) {
  const rumpun = RUMPUN_META[getMapelRumpun(jadwal.mapel)];
  const canFill = editable && timeWindow.canFill;

  const [materi, setMateri] = useState(existingJurnal?.materi ?? '');
  const [metode, setMetode] = useState(existingJurnal?.metode ?? '');
  const [catatan, setCatatan] = useState(existingJurnal?.catatan ?? '');
  const [statusGuru, setStatusGuru] = useState<StatusJurnalGuru>(
    existingJurnal?.status_guru ?? 'Hadir'
  );
  const [absentTags, setAbsentTags] = useState<AbsentTagItem[]>(() =>
    deriveInitialAbsentTags(siswaKelas, existingAbsensiForClass, existingJurnal)
  );
  const [saving, setSaving] = useState(false);

  // Autocomplete state
  const [query, setQuery] = useState('');
  const [pendingSiswa, setPendingSiswa] = useState<Siswa | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMateri(existingJurnal?.materi ?? '');
    setMetode(existingJurnal?.metode ?? '');
    setCatatan(existingJurnal?.catatan ?? '');
    setStatusGuru(existingJurnal?.status_guru ?? 'Hadir');
  }, [existingJurnal?.id, existingJurnal?.materi, existingJurnal?.metode, existingJurnal?.catatan, existingJurnal?.status_guru]);

  useEffect(() => {
    setAbsentTags(deriveInitialAbsentTags(siswaKelas, existingAbsensiForClass, existingJurnal));
  }, [jadwal.id, existingJurnal?.id, siswaKelas, existingAbsensiForClass]);

  const absentIdSet = useMemo(() => new Set(absentTags.map((t) => t.siswa_id)), [absentTags]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return [];
    return siswaKelas
      .filter(
        (s) =>
          !absentIdSet.has(s.id) &&
          (s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [query, siswaKelas, absentIdSet]);

  useEffect(() => {
    setActiveIdx(0);
  }, [suggestions.length, query]);

  const addAbsentStudent = (siswa: Siswa, status: AbsentOnlyStatus) => {
    setAbsentTags((prev) => {
      const filtered = prev.filter((item) => item.siswa_id !== siswa.id);
      return [...filtered, { siswa_id: siswa.id, status }];
    });
    setPendingSiswa(null);
    setQuery('');
    searchInputRef.current?.focus();
  };

  const updateAbsentStatus = (siswaId: number, status: AbsentOnlyStatus) => {
    setAbsentTags((prev) =>
      prev.map((item) => (item.siswa_id === siswaId ? { ...item, status } : item))
    );
  };

  const removeAbsentTag = (siswaId: number) => {
    setAbsentTags((prev) => prev.filter((item) => item.siswa_id !== siswaId));
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setQuery('');
      setPendingSiswa(null);
      return;
    }
    if (suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = suggestions[activeIdx] ?? suggestions[0];
      if (chosen) {
        setPendingSiswa(chosen);
        setQuery('');
      }
    }
  };

  const summaryCounts = useMemo(() => {
    let sakit = 0;
    let izin = 0;
    let alpha = 0;
    absentTags.forEach((t) => {
      if (t.status === 'Sakit') sakit += 1;
      else if (t.status === 'Izin') izin += 1;
      else alpha += 1;
    });
    const hadir = Math.max(0, siswaKelas.length - absentTags.length);
    return { hadir, sakit, izin, alpha };
  }, [absentTags, siswaKelas.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canFill) return;
    setSaving(true);
    try {
      await onSaveRow({
        jadwal,
        existingJurnal,
        materi,
        metode,
        catatan,
        statusGuru,
        absentTags,
        siswaKelas,
        existingAbsensiForClass,
      });
    } finally {
      setSaving(false);
    }
  };

  const isFilled = Boolean(existingJurnal);

  return (
    <div
      className={`transition-colors ${
        isExpanded ? 'bg-emerald-500/[0.04]' : 'hover:bg-black/[0.015]'
      }`}
    >
      {/* Baris Utama Jadwal (Row-Based) */}
      <div className="px-3.5 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          {/* Kolom Jam */}
          <div
            className="px-2.5 py-1.5 rounded-xl border text-center shrink-0 min-w-[92px] sm:min-w-[106px] tabular-nums"
            style={{
              background: 'var(--surface-strong)',
              borderColor: 'var(--row-divider)',
            }}
          >
            <div className="text-[10px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--brand)' }}>
              {getSlotShortLabel(jadwal.jam)}
            </div>
            <div className="text-[11.5px] sm:text-xs font-bold mt-0.5" style={{ color: 'var(--ink)' }}>
              {formatJamDisplay(jadwal.jam)}
            </div>
          </div>

          {/* Kolom Kelas + Mapel + Ringkasan */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className="px-2.5 py-0.5 rounded-lg text-[11px] sm:text-xs font-extrabold shrink-0"
                style={{
                  background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                  color: 'var(--brand)',
                }}
              >
                Kelas {kelasName}
              </span>
              <span className={`${rumpun.cardClass} px-2.5 py-0.5 rounded-lg text-[11px] sm:text-xs font-extrabold truncate max-w-full`}>
                {jadwal.mapel}
              </span>
              {jadwal.hari && (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                  • {jadwal.hari}
                </span>
              )}
              {jadwal.ruang && (
                <span className="hidden sm:inline text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                  • {jadwal.ruang}
                </span>
              )}
              {showGuruName && (
                <span className="text-[11px] font-bold truncate" style={{ color: 'var(--ink-muted)' }}>
                  • {jadwal.guru_nama}
                </span>
              )}
            </div>

            {existingJurnal ? (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px]">
                <span className="font-semibold truncate max-w-[260px] sm:max-w-[420px]" style={{ color: 'var(--ink)' }}>
                  Materi: {existingJurnal.materi}
                </span>
                <span
                  className={`font-bold ${
                    existingJurnal.siswa_tidak_hadir?.trim()
                      ? 'text-rose-600'
                      : 'text-emerald-700'
                  }`}
                >
                  •{' '}
                  {existingJurnal.siswa_tidak_hadir?.trim()
                    ? `Tidak masuk: ${existingJurnal.siswa_tidak_hadir}`
                    : 'Semua siswa hadir'}
                </span>
              </div>
            ) : (
              <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {siswaKelas.length} siswa aktif •{' '}
                {timeWindow.status === 'aktif'
                  ? `Jendela pengisian buka s.d. pkl ${timeWindow.deadlineLabel} WIB`
                  : timeWindow.status === 'belum_mulai'
                    ? `Dibuka pkl ${timeWindow.openLabel}–${timeWindow.deadlineLabel} WIB`
                    : timeWindow.isCorrectionMode
                      ? 'Mode koreksi Admin / Waka Kurikulum aktif'
                      : `Batas pengisian pkl ${timeWindow.openLabel}–${timeWindow.deadlineLabel} WIB`}
              </div>
            )}
          </div>
        </div>

        {/* Status & Tombol Aksi Baris */}
        <div className="flex items-center justify-between md:justify-end gap-2 shrink-0 pt-1 md:pt-0 border-t md:border-t-0" style={{ borderColor: 'var(--row-divider)' }}>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tabular-nums ${
              isFilled
                ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30'
                : timeWindow.status === 'aktif'
                  ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30'
                  : timeWindow.status === 'belum_mulai'
                    ? 'bg-amber-500/15 text-amber-700 border border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-700 border border-rose-500/30'
            }`}
          >
            {isFilled ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Terisi
              </>
            ) : timeWindow.status === 'terlewat' && !timeWindow.canFill ? (
              <>
                <Lock className="w-3 h-3" aria-hidden="true" />
                Terlewat
              </>
            ) : (
              <>
                <Clock className="w-3 h-3" aria-hidden="true" />
                {timeWindow.badgeLabel}
              </>
            )}
          </span>

          {canFill ? (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-expanded={isExpanded}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isExpanded
                  ? 'glass-pill'
                  : isFilled
                    ? 'glass-pill hover:brightness-95'
                    : 'btn-brand shadow-sm'
              }`}
            >
              {isExpanded ? (
                <>
                  Tutup
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              ) : isFilled ? (
                <>
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit Jurnal
                </>
              ) : (
                <>
                  Isi Jurnal
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          ) : isFilled ? (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-expanded={isExpanded}
              className="glass-pill px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              {isExpanded ? 'Tutup' : 'Detail'}
            </button>
          ) : editable ? (
            <button
              type="button"
              disabled
              className="px-3 py-1.5 rounded-full text-[11px] font-bold opacity-65 cursor-not-allowed border tabular-nums"
              style={{
                background: 'var(--surface-subtle)',
                borderColor: 'var(--row-divider)',
                color: 'var(--ink-muted)',
              }}
            >
              {timeWindow.buttonLabel}
            </button>
          ) : null}
        </div>
      </div>

      {/* Panel Expandable: Form Jurnal (Atas) + Presensi Autocomplete (Bawah) */}
      {isExpanded && (
        <div
          className="px-3.5 sm:px-5 pb-4 pt-2 border-t"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          {canFill ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Bagian Atas: Isian Jurnal Mengajar */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-6">
                  <label
                    htmlFor={`materi-${jadwal.id}`}
                    className="block text-[11.5px] font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Materi Pembelajaran / Pokok Bahasan *
                  </label>
                  <input
                    id={`materi-${jadwal.id}`}
                    name="materi"
                    type="text"
                    required
                    autoComplete="off"
                    value={materi}
                    onChange={(e) => setMateri(e.target.value)}
                    placeholder={`Contoh: Bab 2 — Pokok bahasan ${jadwal.mapel}…`}
                    className="glass-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor={`metode-${jadwal.id}`}
                    className="block text-[11.5px] font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Metode / Kegiatan
                  </label>
                  <input
                    id={`metode-${jadwal.id}`}
                    name="metode"
                    type="text"
                    autoComplete="off"
                    value={metode}
                    onChange={(e) => setMetode(e.target.value)}
                    placeholder="Diskusi, tanya jawab, latihan…"
                    className="glass-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor={`status-guru-${jadwal.id}`}
                    className="block text-[11.5px] font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Status Kehadiran Guru
                  </label>
                  <select
                    id={`status-guru-${jadwal.id}`}
                    name="status_guru"
                    value={statusGuru}
                    onChange={(e) => setStatusGuru(e.target.value as StatusJurnalGuru)}
                    className="glass-input w-full px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold"
                  >
                    {STATUS_GURU_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-12">
                  <label
                    htmlFor={`catatan-${jadwal.id}`}
                    className="block text-[11.5px] font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Catatan Kejadian / Kendala Kelas (Opsional)
                  </label>
                  <input
                    id={`catatan-${jadwal.id}`}
                    name="catatan"
                    type="text"
                    autoComplete="off"
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Catatan kondisi pembelajaran, tugas rumah, atau tindak lanjut siswa…"
                    className="glass-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Bagian Bawah: Presensi Siswa Tidak Masuk (Autocomplete) */}
              <div
                className="p-3.5 sm:p-4 rounded-2xl border space-y-3"
                style={{
                  background: 'var(--surface-strong)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
                      <UserMinus className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                      Presensi Siswa Tidak Masuk — Kelas {kelasName}
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      Siswa yang tidak dipilih otomatis dianggap <strong>Hadir</strong>. Ketik 1–2 huruf nama siswa, lalu pilih status <strong>S / I / A</strong>.
                    </p>
                  </div>

                  {/* Ringkasan Live */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 border border-emerald-500/25">
                      {summaryCounts.hadir} Hadir
                    </span>
                    <span className="px-2 py-1 rounded-full bg-violet-500/15 text-violet-700 border border-violet-500/25">
                      {summaryCounts.sakit} S
                    </span>
                    <span className="px-2 py-1 rounded-full bg-sky-500/15 text-sky-700 border border-sky-500/25">
                      {summaryCounts.izin} I
                    </span>
                    <span className="px-2 py-1 rounded-full bg-rose-500/15 text-rose-700 border border-rose-500/25">
                      {summaryCounts.alpha} A
                    </span>
                  </div>
                </div>

                {/* Kotak Autocomplete Pencarian Nama Siswa */}
                <div className="relative">
                  <label htmlFor={`cari-siswa-absen-${jadwal.id}`} className="sr-only">
                    Cari siswa yang tidak masuk di kelas {kelasName}
                  </label>
                  <div className="relative">
                    <Search
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--ink-soft)' }}
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      id={`cari-siswa-absen-${jadwal.id}`}
                      name="cari_siswa_absen"
                      type="text"
                      autoComplete="off"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (pendingSiswa) setPendingSiswa(null);
                      }}
                      onKeyDown={handleSearchKeyDown}
                      placeholder={`Ketik 1–2 huruf nama siswa kelas ${kelasName} yang tidak masuk…`}
                      className="glass-input w-full pl-9 pr-9 py-2 rounded-xl text-xs sm:text-sm"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="Bersihkan pencarian siswa"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/10 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Daftar Saran Autocomplete */}
                  {query.trim().length >= 1 && (
                    <div
                      className="mt-1.5 rounded-xl border shadow-lg overflow-hidden divide-y max-h-60 overflow-y-auto"
                      style={{
                        background: 'var(--surface-strong)',
                        borderColor: 'var(--row-divider)',
                      }}
                    >
                      {suggestions.length === 0 ? (
                        <div className="px-3.5 py-2.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          Tidak ditemukan siswa aktif dengan kata kunci “{query.trim()}” (atau sudah ditambahkan).
                        </div>
                      ) : (
                        suggestions.map((s, idx) => (
                          <div
                            key={s.id}
                            className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                              idx === activeIdx ? 'bg-emerald-500/10' : 'hover:bg-black/[0.03]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setPendingSiswa(s);
                                setQuery('');
                              }}
                              className="text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <span className="font-bold block truncate" style={{ color: 'var(--ink)' }}>
                                {s.nama}
                              </span>
                              <span className="text-[10.5px] tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                                NIS {s.nis} • Klik nama atau pilih S / I / A
                              </span>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              {(['Sakit', 'Izin', 'Alpha'] as AbsentOnlyStatus[]).map((st) => {
                                const meta = ABSENT_STATUS_META[st];
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => addAbsentStudent(s, st)}
                                    title={`Tandai ${s.nama}: ${meta.fullLabel}`}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-opacity ${meta.btnClass}`}
                                  >
                                    {meta.fullLabel}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Bar Pemilih Status saat nama siswa diklik terlebih dahulu */}
                {pendingSiswa && (
                  <div
                    className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                    style={{
                      background: 'var(--surface-subtle)',
                      borderColor: 'var(--brand)',
                    }}
                  >
                    <div className="text-xs">
                      Pilih status ketidakhadiran untuk{' '}
                      <strong style={{ color: 'var(--ink)' }}>{pendingSiswa.nama}</strong>:
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['Sakit', 'Izin', 'Alpha'] as AbsentOnlyStatus[]).map((st) => {
                        const meta = ABSENT_STATUS_META[st];
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => addAbsentStudent(pendingSiswa, st)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${meta.btnClass}`}
                          >
                            {meta.fullLabel}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setPendingSiswa(null)}
                        className="glass-pill px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                {/* Daftar Badge / Tag Siswa Tidak Masuk */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5" aria-live="polite">
                  {absentTags.length === 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold bg-emerald-500/12 text-emerald-700 border border-emerald-500/25">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      Semua siswa hadir ({siswaKelas.length} siswa)
                    </span>
                  ) : (
                    absentTags.map((tag) => {
                      const s = siswaKelas.find((item) => item.id === tag.siswa_id);
                      if (!s) return null;
                      const meta = ABSENT_STATUS_META[tag.status];
                      return (
                        <span
                          key={tag.siswa_id}
                          className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full text-xs font-bold border ${meta.tagClass}`}
                        >
                          <span className="truncate max-w-[160px] sm:max-w-[220px]">{s.nama}</span>
                          <span className="inline-flex items-center rounded-full bg-black/10 p-0.5 gap-0.5">
                            {(['Sakit', 'Izin', 'Alpha'] as AbsentOnlyStatus[]).map((st) => {
                              const code = ABSENT_STATUS_META[st].code;
                              const active = tag.status === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => updateAbsentStatus(tag.siswa_id, st)}
                                  aria-label={`Ubah status ${s.nama} menjadi ${ABSENT_STATUS_META[st].fullLabel}`}
                                  className={`w-5 h-5 rounded-full text-[10px] font-extrabold cursor-pointer transition-colors ${
                                    active ? 'bg-white text-slate-900 shadow-xs' : 'opacity-70 hover:opacity-100'
                                  }`}
                                >
                                  {code}
                                </button>
                              );
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeAbsentTag(tag.siswa_id)}
                            aria-label={`Hapus ${s.nama} dari daftar tidak masuk`}
                            className="w-5 h-5 rounded-full inline-flex items-center justify-center hover:bg-black/15 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Tombol Simpan Baris */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  Menyimpan jurnal otomatis mencatat kehadiran guru sebagai <strong>Hadir</strong> hari ini.
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={onToggleExpand}
                    className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-brand px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {saving
                      ? 'Menyimpan…'
                      : existingJurnal
                        ? 'Perbarui Jurnal & Presensi'
                        : 'Simpan Jurnal & Presensi'}
                  </button>
                </div>
              </div>
            </form>
          ) : existingJurnal ? (
            <div
              className="p-3.5 rounded-2xl border space-y-1.5 text-xs"
              style={{
                background: 'var(--surface-strong)',
                borderColor: 'var(--row-divider)',
              }}
            >
              <div>
                <strong>Materi:</strong> {existingJurnal.materi}
              </div>
              {existingJurnal.metode && (
                <div>
                  <strong>Metode:</strong> {existingJurnal.metode}
                </div>
              )}
              <div>
                <strong>Presensi:</strong>{' '}
                {existingJurnal.siswa_tidak_hadir?.trim() || 'Semua siswa hadir'}
              </div>
              {existingJurnal.catatan && (
                <div>
                  <strong>Catatan:</strong> {existingJurnal.catatan}
                </div>
              )}
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl border bg-amber-500/10 border-amber-500/30 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span>{timeWindow.buttonLabel}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function JurnalPage({ initialJadwalId = null }: JurnalPageProps) {
  const { profile, canEdit, hasRole } = useAuth();
  const {
    data,
    todayISO,
    getKelasById,
    insertRow,
    updateRow,
    deleteRow,
    upsertAbsensiBatch,
  } = useData();
  const { showToast } = useToast();

  const editable = canEdit('jurnal');
  const canOverrideTime = hasRole('admin') || hasRole('waka_kurikulum');
  const isSupervisor = hasRole('admin') || hasRole('kepsek') || hasRole('waka_kurikulum');
  const todayHari = useMemo(() => getHariFromISO(todayISO), [todayISO]);

  // Ticker waktu WIB setiap 30 detik
  const [nowWibMin, setNowWibMin] = useState(() => getNowWibMinutes());
  useEffect(() => {
    const id = window.setInterval(() => setNowWibMin(getNowWibMinutes()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const teacherOwnSlots = useMemo(
    () => getJadwalForTeacher(data.jadwal, profile, data.guru),
    [data.jadwal, profile, data.guru]
  );

  // Jika Waka Kurikulum merangkap mengajar, default tampilkan jadwal pribadinya dulu dengan toggle "Semua Kelas"
  const [viewMode, setViewMode] = useState<'saya' | 'semua'>(() =>
    isSupervisor && teacherOwnSlots.length === 0 ? 'semua' : 'saya'
  );

  useEffect(() => {
    if (isSupervisor && teacherOwnSlots.length === 0) {
      setViewMode('semua');
    } else if (!isSupervisor) {
      setViewMode('saya');
    }
  }, [isSupervisor, teacherOwnSlots.length]);

  const [selectedHari, setSelectedHari] = useState<Hari>(() => todayHari ?? 'Senin');
  const [filterRombelToday, setFilterRombelToday] = useState<string>('');

  useEffect(() => {
    if (todayHari && !canOverrideTime) {
      setSelectedHari(todayHari);
    }
  }, [todayHari, canOverrideTime]);

  const activeHari: Hari | null = canOverrideTime ? selectedHari : todayHari;

  const jurnalByJadwalToday = useMemo(() => {
    const map = new Map<number, JurnalMengajar>();
    data.jurnal_mengajar.forEach((jm) => {
      if (String(jm.tanggal).slice(0, 10) === todayISO && jm.jadwal_id) {
        map.set(jm.jadwal_id, jm);
      }
    });
    return map;
  }, [data.jurnal_mengajar, todayISO]);

  const rowsJadwal = useMemo(() => {
    if (!activeHari) return [];
    const base = isSupervisor && viewMode === 'semua' ? data.jadwal : teacherOwnSlots;
    return base
      .filter((j) => {
        if (j.hari !== activeHari) return false;
        if (isSupervisor && viewMode === 'semua' && filterRombelToday) {
          if (String(j.kelas_id) !== filterRombelToday) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ra = parseJamRange(a.jam)?.[0] ?? 9999;
        const rb = parseJamRange(b.jam)?.[0] ?? 9999;
        if (ra !== rb) return ra - rb;
        return a.kelas_id - b.kelas_id;
      });
  }, [activeHari, isSupervisor, viewMode, data.jadwal, teacherOwnSlots, filterRombelToday]);

  const [expandedJadwalId, setExpandedJadwalId] = useState<number | null>(initialJadwalId);

  // Bila datang dari klik kartu jadwal di Dashboard / Jadwal Saya
  useEffect(() => {
    if (initialJadwalId !== null) {
      const target = data.jadwal.find((j) => j.id === initialJadwalId);
      if (target) {
        if (canOverrideTime && target.hari !== selectedHari) {
          setSelectedHari(target.hari);
        }
        if (isSupervisor && !teacherOwnSlots.some((t) => t.id === target.id)) {
          setViewMode('semua');
        }
        setExpandedJadwalId(target.id);
      }
    }
  }, [initialJadwalId, data.jadwal, canOverrideTime, selectedHari, isSupervisor, teacherOwnSlots]);

  // Otomatis buka baris pertama yang sedang aktif dan belum terisi
  useEffect(() => {
    if (initialJadwalId !== null) return;
    if (!editable) return;
    const firstActiveUnfilled = rowsJadwal.find((j) => {
      const win = getJurnalTimeWindow(j, todayHari, nowWibMin, false);
      return win.status === 'aktif' && !jurnalByJadwalToday.has(j.id);
    });
    if (firstActiveUnfilled) {
      setExpandedJadwalId((prev) => prev ?? firstActiveUnfilled.id);
    }
  }, [rowsJadwal, editable, initialJadwalId, todayHari, nowWibMin, jurnalByJadwalToday]);

  const handleSaveRow = async ({
    jadwal,
    existingJurnal,
    materi,
    metode,
    catatan,
    statusGuru,
    absentTags,
    siswaKelas,
    existingAbsensiForClass,
  }: {
    jadwal: Jadwal;
    existingJurnal: JurnalMengajar | null;
    materi: string;
    metode: string;
    catatan: string;
    statusGuru: StatusJurnalGuru;
    absentTags: AbsentTagItem[];
    siswaKelas: Siswa[];
    existingAbsensiForClass: Absensi[];
  }) => {
    const win = getJurnalTimeWindow(jadwal, todayHari, nowWibMin, canOverrideTime);
    if (!win.canFill) {
      showToast(
        win.status === 'belum_mulai'
          ? `Jurnal belum dibuka. ${win.buttonLabel}.`
          : 'Batas waktu pengisian jurnal (2 jam sejak jam mulai) telah berakhir.',
        'error'
      );
      return;
    }

    const siswaTidakHadirText = absentTags
      .map((tag) => {
        const s = siswaKelas.find((item) => item.id === tag.siswa_id);
        if (!s) return null;
        return `${s.nama} (${ABSENT_STATUS_META[tag.status].label})`;
      })
      .filter(Boolean)
      .join(', ');

    const matchedGuru = data.guru.find(
      (g) => g.nama.toLowerCase().trim() === jadwal.guru_nama.toLowerCase().trim()
    );

    const parsed = jurnalSchema.safeParse({
      tanggal: todayISO,
      jadwal_id: jadwal.id,
      guru_id: matchedGuru ? matchedGuru.id : profile?.guru_id ?? null,
      guru_nama: jadwal.guru_nama || profile?.nama || '',
      kelas_id: jadwal.kelas_id,
      mapel: jadwal.mapel,
      jam_ke: jadwal.jam,
      materi,
      metode,
      catatan,
      status_guru: statusGuru,
      siswa_tidak_hadir: siswaTidakHadirText,
    });

    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali isian jurnal.', 'error');
      return;
    }

    if (existingJurnal) {
      await updateRow('jurnal_mengajar', existingJurnal.id, parsed.data);
    } else {
      await insertRow('jurnal_mengajar', parsed.data);
    }

    // Simpan presensi siswa kelas tersebut (yang tidak dipilih otomatis Hadir)
    if (siswaKelas.length > 0) {
      const absentMap = new Map<number, AbsentOnlyStatus>(
        absentTags.map((t) => [t.siswa_id, t.status])
      );
      const absensiRows = siswaKelas.map((s) => {
        const prevRec = existingAbsensiForClass.find((a) => a.siswa_id === s.id);
        const taggedStatus = absentMap.get(s.id);
        let finalStatus: StatusAbsensi = 'Hadir';
        if (taggedStatus) {
          finalStatus = taggedStatus;
        } else if (prevRec?.status === 'Terlambat') {
          finalStatus = 'Terlambat';
        }
        return {
          tanggal: todayISO,
          siswa_id: s.id,
          kelas_id: jadwal.kelas_id,
          status: finalStatus,
          keterangan: taggedStatus
            ? prevRec?.keterangan?.trim() || `Dicatat dari Jurnal ${jadwal.mapel}`
            : prevRec?.status === 'Terlambat'
              ? prevRec.keterangan
              : '',
        };
      });
      await upsertAbsensiBatch(absensiRows);
    }

    showToast(
      existingJurnal
        ? 'Jurnal dan presensi berhasil diperbarui.'
        : 'Jurnal dan presensi berhasil disimpan (kehadiran guru tercatat Hadir).'
    );
  };

  // Riwayat Jurnal
  const [filterTanggal, setFilterTanggal] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<JurnalMengajar | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.jurnal_mengajar.filter((jm) => {
      if (filterTanggal && String(jm.tanggal).slice(0, 10) !== filterTanggal) return false;
      if (filterKelas && String(jm.kelas_id) !== filterKelas) return false;
      if (q) {
        const kelasName = getKelasById(jm.kelas_id)?.nama_kelas.toLowerCase() ?? '';
        const match =
          jm.materi.toLowerCase().includes(q) ||
          (jm.metode ?? '').toLowerCase().includes(q) ||
          jm.mapel.toLowerCase().includes(q) ||
          jm.guru_nama.toLowerCase().includes(q) ||
          kelasName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [data.jurnal_mengajar, filterTanggal, filterKelas, search, getKelasById]);

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await deleteRow('jurnal_mengajar', deleting.id);
      showToast('Jurnal mengajar berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus jurnal.', 'error');
    } finally {
      setBusyDelete(false);
    }
  };

  const exportCsv = () => {
    const header = [
      'Tanggal',
      'Jam',
      'Kelas',
      'Mapel',
      'Guru',
      'Status Guru',
      'Materi',
      'Metode',
      'Siswa Tidak Hadir',
      'Catatan',
    ].join(',');
    const rows = filteredHistory.map((jm) =>
      [
        csvCell(jm.tanggal),
        csvCell(jm.jam_ke),
        csvCell(getKelasById(jm.kelas_id)?.nama_kelas ?? '-'),
        csvCell(jm.mapel),
        csvCell(jm.guru_nama),
        csvCell(jm.status_guru),
        csvCell(jm.materi),
        csvCell(jm.metode ?? ''),
        csvCell(jm.siswa_tidak_hadir),
        csvCell(jm.catatan),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Jurnal_dan_Presensi_${todayISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Ekspor CSV jurnal dan presensi berhasil diunduh.');
  };

  const statusBadge = (st: StatusJurnalGuru) => {
    switch (st) {
      case 'Hadir':
        return 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/25';
      case 'Tugas Luar':
        return 'bg-sky-500/15 text-sky-700 border border-sky-500/25';
      case 'Sakit':
        return 'bg-violet-500/15 text-violet-700 border border-violet-500/25';
      case 'Izin':
        return 'bg-amber-500/15 text-amber-700 border border-amber-500/25';
      default:
        return 'bg-rose-500/15 text-rose-700 border border-rose-500/25';
    }
  };

  const filledTodayCount = useMemo(
    () => rowsJadwal.filter((j) => jurnalByJadwalToday.has(j.id)).length,
    [rowsJadwal, jurnalByJadwalToday]
  );

  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
              Jurnal dan Presensi
            </h1>
            <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
              WIB {formatMinutesDot(nowWibMin)}
            </span>
            <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
              {todayHari ?? 'Minggu'}, {formatTanggalIndo(todayISO)}
            </span>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
            Daftar jadwal mengajar hari ini per baris. Buka baris jadwal yang sedang berlangsung (maks. 2 jam sejak jam mulai) untuk mengisi jurnal sekaligus presensi siswa tidak masuk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSupervisor && teacherOwnSlots.length > 0 && (
            <div className="glass-pill p-1 rounded-full inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setViewMode('saya')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                  viewMode === 'saya' ? 'btn-brand' : ''
                }`}
                style={viewMode === 'saya' ? undefined : { color: 'var(--ink-muted)' }}
              >
                Jadwal Saya
              </button>
              <button
                type="button"
                onClick={() => setViewMode('semua')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                  viewMode === 'semua' ? 'btn-brand' : ''
                }`}
                style={viewMode === 'semua' ? undefined : { color: 'var(--ink-muted)' }}
              >
                Semua Kelas
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={exportCsv}
            className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* Filter Hari & Kelas khusus Supervisor / Mode Koreksi */}
      {(canOverrideTime || (isSupervisor && viewMode === 'semua')) && (
        <div className="glass-card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {canOverrideTime && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold mr-1" style={{ color: 'var(--ink-muted)' }}>
                Hari KBM:
              </span>
              {HARI_KBM.map((h) => {
                const isToday = h === todayHari;
                const active = selectedHari === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setSelectedHari(h)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                      active ? 'btn-brand' : 'glass-pill'
                    }`}
                  >
                    {h}
                    {isToday ? ' (Hari Ini)' : ''}
                  </button>
                );
              })}
            </div>
          )}

          {isSupervisor && viewMode === 'semua' && (
            <div className="flex items-center gap-2">
              <label htmlFor="filter-rombel-today" className="text-[11px] font-bold shrink-0" style={{ color: 'var(--ink-muted)' }}>
                Filter Kelas:
              </label>
              <select
                id="filter-rombel-today"
                value={filterRombelToday}
                onChange={(e) => setFilterRombelToday(e.target.value)}
                className="glass-input px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                <option value="">Semua Kelas ({data.kelas.length})</option>
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    Kelas {k.nama_kelas}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Daftar Jadwal Hari Ini Per Baris */}
      <section className="glass-card overflow-hidden">
        <div
          className="px-4 sm:px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--ink)' }}>
              Jadwal Mengajar {activeHari ? `Hari ${activeHari}` : 'Hari Ini'}
            </h2>
          </div>
          <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            {filledTodayCount} dari {rowsJadwal.length} baris jadwal terisi
          </span>
        </div>

        {rowsJadwal.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={BookOpen}
              title={
                activeHari
                  ? `Tidak ada jadwal mengajar pada hari ${activeHari}`
                  : 'Hari ini bukan hari KBM aktif'
              }
              description={
                canOverrideTime
                  ? 'Pilih tab hari lain di atas jika Anda perlu melakukan koreksi jurnal dan presensi.'
                  : 'Baris pengisian jurnal dan presensi otomatis muncul sesuai jadwal mengajar Anda pada hari aktif.'
              }
            />
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--row-divider)' }}>
            {rowsJadwal.map((j) => {
              const kelasName = getKelasById(j.kelas_id)?.nama_kelas ?? '-';
              const siswaKelas = data.siswa
                .filter((s) => s.kelas_id === j.kelas_id && s.status === 'Aktif')
                .sort((a, b) => a.nama.localeCompare(b.nama));
              const existingAbsensiForClass = data.absensi.filter(
                (a) => a.kelas_id === j.kelas_id && String(a.tanggal).slice(0, 10) === todayISO
              );
              const existingJurnal = jurnalByJadwalToday.get(j.id) ?? null;
              const win = getJurnalTimeWindow(j, todayHari, nowWibMin, canOverrideTime);
              const isExpanded = expandedJadwalId === j.id;

              return (
                <JadwalJurnalRow
                  key={j.id}
                  jadwal={j}
                  kelasName={kelasName}
                  showGuruName={isSupervisor && viewMode === 'semua'}
                  siswaKelas={siswaKelas}
                  existingJurnal={existingJurnal}
                  existingAbsensiForClass={existingAbsensiForClass}
                  timeWindow={win}
                  editable={editable}
                  isExpanded={isExpanded}
                  onToggleExpand={() =>
                    setExpandedJadwalId((prev) => (prev === j.id ? null : j.id))
                  }
                  onSaveRow={handleSaveRow}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Riwayat Jurnal dan Presensi (Kompak di HP, Tabel di Desktop) */}
      <section className="space-y-3 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold" style={{ color: 'var(--ink)' }}>
              Riwayat Jurnal dan Presensi
            </h2>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Rekap jurnal KBM dan catatan siswa tidak masuk yang telah tersimpan.
            </p>
          </div>
          <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            {filteredHistory.length} entri tercatat
          </span>
        </div>

        <div className="glass-card p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--ink-soft)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Cari riwayat jurnal"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mapel, materi, guru, kelas…"
              className="glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs sm:text-sm"
            />
          </div>
          <input
            type="date"
            aria-label="Filter tanggal riwayat jurnal"
            value={filterTanggal}
            onChange={(e) => setFilterTanggal(e.target.value)}
            className="glass-input px-3 py-2 rounded-xl text-xs sm:text-sm tabular-nums"
          />
          <select
            aria-label="Filter kelas riwayat jurnal"
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="glass-input px-3 py-2 rounded-xl text-xs sm:text-sm"
          >
            <option value="">Semua Kelas</option>
            {data.kelas.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>

        <div className="glass-card overflow-hidden">
          {filteredHistory.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={BookOpen}
                title="Belum ada riwayat jurnal"
                description="Isi jurnal dan presensi dari baris jadwal mengajar di atas saat jam pelajaran berlangsung."
              />
            </div>
          ) : (
            <>
              {/* Tampilan Mobile Kompak (< 768px) — Tanpa Scroll Kanan */}
              <div className="md:hidden divide-y" style={{ borderColor: 'var(--row-divider)' }}>
                {filteredHistory.map((jm) => {
                  const kName = getKelasById(jm.kelas_id)?.nama_kelas ?? '-';
                  return (
                    <div key={jm.id} className="p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span
                            className="px-2 py-0.5 rounded-md text-[10.5px] font-extrabold"
                            style={{
                              background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                              color: 'var(--brand)',
                            }}
                          >
                            {kName}
                          </span>
                          <span className="font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                            {jm.mapel}
                          </span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusBadge(jm.status_guru)}`}>
                          {jm.status_guru}
                        </span>
                      </div>

                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {formatTanggalIndo(jm.tanggal)} • {formatJamDisplay(jm.jam_ke)} • {jm.guru_nama}
                      </div>

                      <div className="font-medium leading-snug" style={{ color: 'var(--ink)' }}>
                        {jm.materi}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span
                          className={`text-[11px] font-semibold truncate ${
                            jm.siswa_tidak_hadir?.trim() ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {jm.siswa_tidak_hadir?.trim()
                            ? `Absen: ${jm.siswa_tidak_hadir}`
                            : 'Semua hadir'}
                        </span>
                        {editable && canOverrideTime && (
                          <button
                            type="button"
                            onClick={() => setDeleting(jm)}
                            aria-label={`Hapus jurnal ${jm.mapel}`}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tampilan Desktop (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr
                      className="text-left text-xs uppercase tracking-wider border-b"
                      style={{ color: 'var(--ink-muted)', borderColor: 'var(--row-divider)' }}
                    >
                      <th className="py-3 px-4">Tanggal & Jam</th>
                      <th className="py-3 px-3">Kelas & Mapel</th>
                      <th className="py-3 px-3">Guru</th>
                      <th className="py-3 px-3">Materi & Metode</th>
                      <th className="py-3 px-3">Presensi Tidak Masuk</th>
                      <th className="py-3 px-3">Status</th>
                      {editable && canOverrideTime && <th className="py-3 px-4 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--row-divider)' }}>
                    {filteredHistory.map((jm) => {
                      const k = getKelasById(jm.kelas_id);
                      return (
                        <tr key={jm.id} className="hover:bg-black/[0.02] transition-colors align-top">
                          <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                            <div className="font-semibold text-xs" style={{ color: 'var(--ink)' }}>
                              {formatTanggalIndo(jm.tanggal)}
                            </div>
                            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              {formatJamDisplay(jm.jam_ke)}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                              style={{
                                background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                                color: 'var(--brand)',
                              }}
                            >
                              {k?.nama_kelas ?? '-'}
                            </span>
                            <div className="font-bold text-xs mt-1" style={{ color: 'var(--ink)' }}>
                              {jm.mapel}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                            {jm.guru_nama}
                          </td>
                          <td className="py-3 px-3 max-w-xs">
                            <div className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--ink)' }}>
                              {jm.materi}
                            </div>
                            {jm.metode && (
                              <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                                Metode: {jm.metode}
                              </div>
                            )}
                            {jm.catatan && (
                              <div className="text-[11px] italic mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                                Catatan: {jm.catatan}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs max-w-[220px]">
                            {jm.siswa_tidak_hadir?.trim() ? (
                              <span className="font-semibold text-rose-600">
                                {jm.siswa_tidak_hadir}
                              </span>
                            ) : (
                              <span className="font-semibold text-emerald-700">Semua hadir</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusBadge(jm.status_guru)}`}>
                              {jm.status_guru}
                            </span>
                          </td>
                          {editable && canOverrideTime && (
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setDeleting(jm)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                aria-label={`Hapus jurnal ${jm.mapel}`}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Jurnal Mengajar"
        message={`Yakin ingin menghapus jurnal ${deleting?.mapel ?? ''} (${formatTanggalIndo(deleting?.tanggal ?? '')})?`}
        busy={busyDelete}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
