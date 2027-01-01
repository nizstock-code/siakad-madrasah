import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { formatTanggalIndo } from '../../lib/format';
import { kalenderSchema } from '../../lib/validation';
import type {
  KalenderPendidikan,
  KategoriKalender,
  WarnaKalender,
} from '../../types/database';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

const BULAN_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const KATEGORI_OPTIONS: Array<{
  kategori: KategoriKalender;
  defaultWarna: WarnaKalender;
}> = [
  { kategori: 'Kegiatan Madrasah', defaultWarna: 'hijau' },
  { kategori: 'Ujian / PTS / PAS', defaultWarna: 'kuning' },
  { kategori: 'Hari Libur', defaultWarna: 'merah' },
  { kategori: 'Rapat / Agenda Guru', defaultWarna: 'biru' },
];

const WARNA_META: Record<
  WarnaKalender,
  {
    label: string;
    legendDesc: string;
    dotClass: string;
    cellClass: string;
    badgeClass: string;
    priority: number;
  }
> = {
  hijau: {
    label: 'Hijau',
    legendDesc: 'Kegiatan Madrasah',
    dotClass: 'bg-emerald-500',
    cellClass: 'bg-emerald-500/18 border-emerald-500/45 text-emerald-700',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30',
    priority: 2,
  },
  kuning: {
    label: 'Kuning / Oranye',
    legendDesc: 'Ujian / PTS / PAS',
    dotClass: 'bg-amber-500',
    cellClass: 'bg-amber-500/22 border-amber-500/45 text-amber-700',
    badgeClass: 'bg-amber-500/18 text-amber-700 border border-amber-500/35',
    priority: 3,
  },
  merah: {
    label: 'Merah',
    legendDesc: 'Hari Libur',
    dotClass: 'bg-rose-500',
    cellClass: 'bg-rose-500/18 border-rose-500/45 text-rose-600',
    badgeClass: 'bg-rose-500/15 text-rose-600 border border-rose-500/30',
    priority: 4,
  },
  biru: {
    label: 'Biru',
    legendDesc: 'Rapat / Agenda Guru',
    dotClass: 'bg-sky-500',
    cellClass: 'bg-sky-500/18 border-sky-500/45 text-sky-700',
    badgeClass: 'bg-sky-500/15 text-sky-700 border border-sky-500/30',
    priority: 1,
  },
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makeIsoDate(year: number, monthIndex0: number, day: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}

export function KalenderPendidikanWidget() {
  const { canEdit } = useAuth();
  const { data, todayISO, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  // Hanya Admin/TU & Waka Kurikulum yang memiliki izin kelola kalender_pendidikan
  const canManage = canEdit('kalender_pendidikan');

  const initialYear = Number(todayISO.slice(0, 4)) || 2027;
  const initialMonth = (Number(todayISO.slice(5, 7)) || 1) - 1;

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [selectedDate, setSelectedDate] = useState(todayISO);

  // Modal Tambah / Edit Agenda
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<KalenderPendidikan | null>(null);
  const [deleting, setDeleting] = useState<KalenderPendidikan | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<{
    judul: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    kategori: string;
    warna: WarnaKalender;
    keterangan: string;
  }>({
    judul: '',
    tanggal_mulai: todayISO,
    tanggal_selesai: todayISO,
    kategori: 'Kegiatan Madrasah',
    warna: 'hijau',
    keterangan: '',
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    setViewYear(initialYear);
    setViewMonth(initialMonth);
    setSelectedDate(todayISO);
  };

  // Bangun sel grid Senin–Minggu untuk bulan aktif
  const calendarCells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay(); // 0=Min, 1=Sen...
    const mondayOffset = (firstDayJs + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const totalSlots = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
      isSunday: boolean;
    }> = [];

    for (let i = 0; i < totalSlots; i++) {
      const dayOffset = i - mondayOffset + 1;
      const isSunday = i % 7 === 6;

      if (dayOffset < 1) {
        const py = viewMonth === 0 ? viewYear - 1 : viewYear;
        const pm = viewMonth === 0 ? 11 : viewMonth - 1;
        const d = prevMonthDays + dayOffset;
        cells.push({
          iso: makeIsoDate(py, pm, d),
          day: d,
          inCurrentMonth: false,
          isSunday,
        });
      } else if (dayOffset > daysInMonth) {
        const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
        const nm = viewMonth === 11 ? 0 : viewMonth + 1;
        const d = dayOffset - daysInMonth;
        cells.push({
          iso: makeIsoDate(ny, nm, d),
          day: d,
          inCurrentMonth: false,
          isSunday,
        });
      } else {
        cells.push({
          iso: makeIsoDate(viewYear, viewMonth, dayOffset),
          day: dayOffset,
          inCurrentMonth: true,
          isSunday,
        });
      }
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Peta agenda per tanggal ISO pada sel yang terlihat
  const eventsByIso = useMemo(() => {
    const map = new Map<string, KalenderPendidikan[]>();
    if (calendarCells.length === 0) return map;
    const minIso = calendarCells[0].iso;
    const maxIso = calendarCells[calendarCells.length - 1].iso;

    data.kalender_pendidikan.forEach((ev) => {
      const start = String(ev.tanggal_mulai).slice(0, 10);
      const end = String(ev.tanggal_selesai || ev.tanggal_mulai).slice(0, 10);
      if (end < minIso || start > maxIso) return;

      calendarCells.forEach((cell) => {
        if (cell.iso >= start && cell.iso <= end) {
          const arr = map.get(cell.iso) ?? [];
          arr.push(ev);
          map.set(cell.iso, arr);
        }
      });
    });

    return map;
  }, [calendarCells, data.kalender_pendidikan]);

  // Daftar seluruh agenda di bulan yang sedang dilihat
  const monthEvents = useMemo(() => {
    const monthStart = makeIsoDate(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const monthEnd = makeIsoDate(viewYear, viewMonth, daysInMonth);

    return data.kalender_pendidikan
      .filter((ev) => {
        const start = String(ev.tanggal_mulai).slice(0, 10);
        const end = String(ev.tanggal_selesai || ev.tanggal_mulai).slice(0, 10);
        return end >= monthStart && start <= monthEnd;
      })
      .sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai));
  }, [data.kalender_pendidikan, viewYear, viewMonth]);

  const selectedEvents = useMemo(() => {
    return data.kalender_pendidikan.filter((ev) => {
      const start = String(ev.tanggal_mulai).slice(0, 10);
      const end = String(ev.tanggal_selesai || ev.tanggal_mulai).slice(0, 10);
      return selectedDate >= start && selectedDate <= end;
    });
  }, [data.kalender_pendidikan, selectedDate]);

  const openCreate = (targetDate = selectedDate) => {
    setEditing(null);
    setForm({
      judul: '',
      tanggal_mulai: targetDate,
      tanggal_selesai: targetDate,
      kategori: 'Kegiatan Madrasah',
      warna: 'hijau',
      keterangan: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ev: KalenderPendidikan) => {
    setEditing(ev);
    setForm({
      judul: ev.judul,
      tanggal_mulai: String(ev.tanggal_mulai).slice(0, 10),
      tanggal_selesai: String(ev.tanggal_selesai || ev.tanggal_mulai).slice(0, 10),
      kategori: ev.kategori || 'Kegiatan Madrasah',
      warna: (ev.warna in WARNA_META ? ev.warna : 'hijau') as WarnaKalender,
      keterangan: ev.keterangan || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = kalenderSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data agenda.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateRow('kalender_pendidikan', editing.id, parsed.data);
        showToast('Agenda Kalender Pendidikan berhasil diperbarui.');
      } else {
        await insertRow('kalender_pendidikan', parsed.data);
        showToast('Agenda baru berhasil ditambahkan ke Kalender Pendidikan.');
      }
      setSelectedDate(parsed.data.tanggal_mulai);
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan agenda kalender.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('kalender_pendidikan', deleting.id);
      showToast('Agenda Kalender Pendidikan berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus agenda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass-card p-4 sm:p-6 space-y-4">
      {/* Header Kalender */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <CalendarDays className="w-5 h-5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            Kalender Pendidikan Madrasah
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Klik tanggal untuk melihat detail agenda akademik, ujian, rapat guru, dan hari libur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-pill p-1 rounded-full inline-flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="p-1.5 rounded-full hover:bg-black/10 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="px-2.5 text-xs sm:text-sm font-extrabold min-w-[122px] text-center tabular-nums" style={{ color: 'var(--ink)' }}>
              {BULAN_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="p-1.5 rounded-full hover:bg-black/10 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpToday}
            className="glass-pill px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer hover:brightness-95"
          >
            Hari Ini
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => openCreate(selectedDate)}
              className="btn-brand px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Agenda
            </button>
          )}
        </div>
      </div>

      {/* Grid Kalender Bulanan (Senin-Minggu) + Panel Detail Tanggal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Grid 7 Kolom */}
        <div className="lg:col-span-8 space-y-3">
          <div
            className="rounded-2xl border p-2 sm:p-3"
            style={{
              background: 'var(--surface-subtle)',
              borderColor: 'var(--row-divider)',
            }}
          >
            {/* Header Hari Senin–Minggu */}
            <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
              {HARI_HEADERS.map((h, idx) => (
                <div
                  key={h}
                  className={`py-1 text-[10.5px] sm:text-xs font-extrabold uppercase tracking-wider ${
                    idx === 6 ? 'text-rose-500' : ''
                  }`}
                  style={idx === 6 ? undefined : { color: 'var(--ink-muted)' }}
                >
                  {h}
                </div>
              ))}
            </div>

            {/* Sel Tanggal */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarCells.map((cell) => {
                const dayEvents = eventsByIso.get(cell.iso) ?? [];
                const topEvent =
                  dayEvents.length > 0
                    ? [...dayEvents].sort(
                        (a, b) =>
                          (WARNA_META[b.warna]?.priority ?? 0) -
                          (WARNA_META[a.warna]?.priority ?? 0)
                      )[0]
                    : null;
                const topMeta = topEvent ? WARNA_META[topEvent.warna] ?? WARNA_META.hijau : null;
                const isToday = cell.iso === todayISO;
                const isSelected = cell.iso === selectedDate;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    aria-label={`${formatTanggalIndo(cell.iso)}${
                      dayEvents.length > 0 ? `, ${dayEvents.length} agenda` : ''
                    }`}
                    className={`min-h-[46px] sm:min-h-[68px] p-1 sm:p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                      topMeta
                        ? topMeta.cellClass
                        : 'hover:bg-black/[0.04]'
                    } ${!cell.inCurrentMonth ? 'opacity-40' : ''} ${
                      isSelected ? 'ring-2 ring-[var(--brand)] shadow-xs' : ''
                    }`}
                    style={
                      topMeta
                        ? undefined
                        : {
                            background: 'var(--surface-strong)',
                            borderColor: isToday ? 'var(--brand)' : 'var(--row-divider)',
                          }
                    }
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-[11px] sm:text-xs font-extrabold tabular-nums inline-flex items-center justify-center ${
                          isToday
                            ? 'w-5 h-5 sm:w-6 sm:h-6 rounded-full text-white'
                            : cell.isSunday && !topMeta
                              ? 'text-rose-500'
                              : ''
                        }`}
                        style={
                          isToday
                            ? { background: 'var(--brand)' }
                            : !topMeta && !cell.isSunday
                              ? { color: 'var(--ink)' }
                              : undefined
                        }
                      >
                        {cell.day}
                      </span>

                      {dayEvents.length > 0 && (
                        <span className="flex items-center gap-0.5">
                          {dayEvents.slice(0, 3).map((ev) => {
                            const wm = WARNA_META[ev.warna] ?? WARNA_META.hijau;
                            return (
                              <span
                                key={ev.id}
                                className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${wm.dotClass}`}
                              />
                            );
                          })}
                        </span>
                      )}
                    </div>

                    {topEvent && (
                      <span className="hidden sm:block text-[10px] font-bold leading-tight truncate w-full mt-1">
                        {topEvent.judul}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legenda Warna Kalender */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
            {(Object.keys(WARNA_META) as WarnaKalender[]).map((wk) => {
              const meta = WARNA_META[wk];
              return (
                <span key={wk} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                  <span>{meta.legendDesc}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Panel Detail Tanggal Terpilih & Daftar Agenda Bulan Ini */}
        <div
          className="lg:col-span-4 rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3"
          style={{
            background: 'var(--surface-subtle)',
            borderColor: 'var(--row-divider)',
          }}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--row-divider)' }}>
              <div>
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
                  Detail Tanggal Terpilih
                </div>
                <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
                  {formatTanggalIndo(selectedDate)}
                </div>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openCreate(selectedDate)}
                  aria-label="Tambah agenda pada tanggal ini"
                  className="glass-pill px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Agenda
                </button>
              )}
            </div>

            {selectedEvents.length > 0 ? (
              <div className="space-y-2.5">
                {selectedEvents.map((ev) => {
                  const wm = WARNA_META[ev.warna] ?? WARNA_META.hijau;
                  const sameDay =
                    String(ev.tanggal_mulai).slice(0, 10) ===
                    String(ev.tanggal_selesai || ev.tanggal_mulai).slice(0, 10);
                  return (
                    <div
                      key={ev.id}
                      className="p-3 rounded-xl border space-y-1.5"
                      style={{
                        background: 'var(--surface-strong)',
                        borderColor: 'var(--row-divider)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${wm.badgeClass}`}>
                          {ev.kategori}
                        </span>
                        {canManage && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEdit(ev)}
                              aria-label={`Edit agenda ${ev.judul}`}
                              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(ev)}
                              aria-label={`Hapus agenda ${ev.judul}`}
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="text-xs sm:text-sm font-extrabold leading-snug" style={{ color: 'var(--ink)' }}>
                        {ev.judul}
                      </div>

                      <div className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                        {sameDay
                          ? formatTanggalIndo(ev.tanggal_mulai)
                          : `${formatTanggalIndo(ev.tanggal_mulai)} s.d. ${formatTanggalIndo(ev.tanggal_selesai)}`}
                      </div>

                      {ev.keterangan && (
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                          {ev.keterangan}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>
                Tidak ada agenda khusus pada tanggal ini (KBM berjalan normal sesuai jadwal).
              </p>
            )}

            {/* Daftar Ringkas Agenda Bulan Ini */}
            <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--row-divider)' }}>
              <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                Agenda {BULAN_NAMES[viewMonth]} {viewYear} ({monthEvents.length})
              </div>
              {monthEvents.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                  Belum ada agenda tercatat pada bulan ini.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {monthEvents.map((ev) => {
                    const wm = WARNA_META[ev.warna] ?? WARNA_META.hijau;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedDate(String(ev.tanggal_mulai).slice(0, 10))}
                        className="w-full p-2 rounded-xl border text-left flex items-center gap-2 hover:brightness-97 cursor-pointer transition-colors"
                        style={{
                          background: 'var(--surface-strong)',
                          borderColor: 'var(--row-divider)',
                        }}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${wm.dotClass}`} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate" style={{ color: 'var(--ink)' }}>
                            {ev.judul}
                          </div>
                          <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                            {formatTanggalIndo(ev.tanggal_mulai)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Agenda (Khusus Admin & Waka Kurikulum) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Agenda Kalender Pendidikan' : 'Tambah Agenda Kalender Pendidikan'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label htmlFor="kal-judul" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
              Judul Kegiatan / Agenda *
            </label>
            <input
              id="kal-judul"
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: Penilaian Tengah Semester (PTS) Genap…"
              className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="kal-mulai" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Tanggal Mulai *
              </label>
              <input
                id="kal-mulai"
                type="date"
                required
                value={form.tanggal_mulai}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    tanggal_mulai: v,
                    tanggal_selesai: prev.tanggal_selesai < v ? v : prev.tanggal_selesai,
                  }));
                }}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="kal-selesai" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Tanggal Selesai *
              </label>
              <input
                id="kal-selesai"
                type="date"
                required
                min={form.tanggal_mulai}
                value={form.tanggal_selesai}
                onChange={(e) => setForm({ ...form, tanggal_selesai: e.target.value })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="kal-kategori" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Kategori Kegiatan *
              </label>
              <select
                id="kal-kategori"
                value={form.kategori}
                onChange={(e) => {
                  const kat = e.target.value;
                  const preset = KATEGORI_OPTIONS.find((k) => k.kategori === kat);
                  setForm((prev) => ({
                    ...prev,
                    kategori: kat,
                    warna: preset ? preset.defaultWarna : prev.warna,
                  }));
                }}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm font-semibold"
              >
                {KATEGORI_OPTIONS.map((opt) => (
                  <option key={opt.kategori} value={opt.kategori}>
                    {opt.kategori}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Warna Highlight Kalender *
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(WARNA_META) as WarnaKalender[]).map((wk) => {
                  const meta = WARNA_META[wk];
                  const active = form.warna === wk;
                  return (
                    <button
                      key={wk}
                      type="button"
                      onClick={() => setForm({ ...form, warna: wk })}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active ? meta.cellClass : 'glass-pill'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="kal-ket" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
              Keterangan Detail (Opsional)
            </label>
            <textarea
              id="kal-ket"
              rows={3}
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              placeholder="Rincian pelaksanaan kegiatan, peserta, atau catatan tambahan…"
              className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-brand px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {saving ? 'Menyimpan…' : 'Simpan Agenda'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Agenda Kalender"
        message={`Yakin ingin menghapus agenda "${deleting?.judul ?? ''}" dari Kalender Pendidikan?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
