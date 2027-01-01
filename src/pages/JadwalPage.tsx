import { Fragment, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { HARI_LIST, MAPEL_LIST } from '../lib/constants';
import {
  getHariFromISO,
  getNowWibMinutes,
  isJamOverlap,
} from '../lib/format';
import {
  analyzeScheduleConflicts,
  CANONICAL_SLOTS_2JP,
  estimateJpFromJam,
  formatJamDisplay,
  getGridSlotsForSchedules,
  getJadwalForTeacher,
  getJurnalTimeWindow,
  getMapelRumpun,
  isSabtuEkstrakurikuler,
  isSlotActiveOnDay,
  ISTIRAHAT_AFTER_SLOT_2JP,
  matchJadwalToSlotIndex,
  PEMBIASAAN_BY_DAY,
  PEMBIASAAN_JAM,
  RUMPUN_LIST,
  RUMPUN_META,
} from '../lib/scheduleUtils';
import { jadwalSchema } from '../lib/validation';
import type { Hari, Jadwal } from '../types/database';
import { AutoSchedulerModal } from '../components/ui/AutoSchedulerModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

interface JadwalPageProps {
  onSelectJadwalForJurnal?: (jadwalId: number) => void;
}

type ManagerViewMode = 'matrix_kelas' | 'matrix_guru' | 'kartu';
type PageTab = 'jadwal_saya' | 'seluruh_jadwal' | 'kelola';
type AllViewMode = 'per_kelas' | 'per_hari';

export function JadwalPage({ onSelectJadwalForJurnal }: JadwalPageProps) {
  const { profile, canEdit, hasRole } = useAuth();
  const { data, todayISO, getKelasById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('jadwal');
  const canOverrideTime = hasRole('admin') || hasRole('waka_kurikulum');
  const isTeacherCapable =
    hasRole('guru') || hasRole('wali_kelas') || hasRole('waka_kesiswaan');
  const isReadOnlySupervisor = hasRole('kepsek') && !editable && !isTeacherCapable;
  const todayHari = useMemo(() => getHariFromISO(todayISO), [todayISO]);

  // Live WIB ticker untuk badge status waktu di Jadwal Saya
  const [nowWibMin, setNowWibMin] = useState(() => getNowWibMinutes());
  useEffect(() => {
    const id = window.setInterval(() => setNowWibMin(getNowWibMinutes()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Admin/Waka default 'kelola'; Guru/Wali default 'jadwal_saya'; Kepsek read-only default 'seluruh_jadwal'
  const [pageTab, setPageTab] = useState<PageTab>(() =>
    editable ? 'kelola' : isReadOnlySupervisor ? 'seluruh_jadwal' : 'jadwal_saya'
  );
  const [managerView, setManagerView] = useState<ManagerViewMode>('matrix_kelas');
  const [selectedKelasId, setSelectedKelasId] = useState<string>('');
  const [selectedGuru, setSelectedGuru] = useState<string>('');
  const [filterHari, setFilterHari] = useState<'Semua' | Hari>('Semua');

  // Filter khusus tab "Seluruh Jadwal"
  const [allViewMode, setAllViewMode] = useState<AllViewMode>('per_kelas');
  const [allKelasId, setAllKelasId] = useState<string>('');
  const [allHari, setAllHari] = useState<Hari>(() => todayHari ?? 'Senin');
  const [allSearch, setAllSearch] = useState('');

  const [autoOpen, setAutoOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Jadwal | null>(null);
  const [deleting, setDeleting] = useState<Jadwal | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    hari: 'Senin' as Hari,
    jam: '07.45–08.50',
    kelas_id: '',
    mapel: '',
    guru_nama: '',
    ruang: '',
  });

  const kelasNameById = useMemo(() => {
    const m = new Map<number, string>();
    data.kelas.forEach((k) => m.set(k.id, k.nama_kelas));
    return m;
  }, [data.kelas]);

  const sortedKelas = useMemo(
    () => [...data.kelas].sort((a, b) => a.id - b.id),
    [data.kelas]
  );

  const activeKelasId = useMemo(() => {
    if (selectedKelasId && data.kelas.some((k) => String(k.id) === selectedKelasId)) {
      return Number(selectedKelasId);
    }
    return sortedKelas[0]?.id ?? null;
  }, [selectedKelasId, data.kelas, sortedKelas]);

  const activeAllKelasId = useMemo(() => {
    if (allKelasId && data.kelas.some((k) => String(k.id) === allKelasId)) {
      return Number(allKelasId);
    }
    return sortedKelas[0]?.id ?? null;
  }, [allKelasId, data.kelas, sortedKelas]);

  const activeGuruNama = useMemo(() => {
    if (selectedGuru) return selectedGuru;
    return data.guru[0]?.nama ?? '';
  }, [selectedGuru, data.guru]);

  // Jadwal milik guru aktif untuk tab "Jadwal Saya"
  const myJadwal = useMemo(
    () => getJadwalForTeacher(data.jadwal, profile, data.guru),
    [data.jadwal, profile, data.guru]
  );

  const myTotalJp = useMemo(
    () => myJadwal.reduce((acc, j) => acc + estimateJpFromJam(j.jam), 0),
    [myJadwal]
  );

  // Status keterisian jurnal per slot (hari ini)
  const jurnalTodayByJadwal = useMemo(() => {
    const set = new Set<number>();
    data.jurnal_mengajar.forEach((jm) => {
      if (String(jm.tanggal).slice(0, 10) === todayISO && jm.jadwal_id) {
        set.add(jm.jadwal_id);
      }
    });
    return set;
  }, [data.jurnal_mengajar, todayISO]);

  // Analisis bentrok global untuk Manajemen Jadwal
  const globalAnalysis = useMemo(
    () => analyzeScheduleConflicts(data.jadwal, kelasNameById),
    [data.jadwal, kelasNameById]
  );

  // Deteksi bentrok pada form modal manual
  const conflicts = useMemo(() => {
    if (!modalOpen || !form.hari || !form.jam || !form.kelas_id) return [];
    const targetKelasId = Number(form.kelas_id);
    const targetGuru = form.guru_nama.trim().toLowerCase();
    const targetRuang = form.ruang.trim().toLowerCase();

    const hits: string[] = [];
    data.jadwal.forEach((existing) => {
      if (editing && existing.id === editing.id) return;
      if (existing.hari !== form.hari) return;
      if (!isJamOverlap(existing.jam, form.jam)) return;

      const kName = getKelasById(existing.kelas_id)?.nama_kelas ?? `Kelas #${existing.kelas_id}`;
      if (existing.kelas_id === targetKelasId) {
        hits.push(`Bentrok kelas ${kName} (${formatJamDisplay(existing.jam)} • ${existing.mapel})`);
      }
      if (targetGuru && existing.guru_nama.trim().toLowerCase() === targetGuru) {
        hits.push(
          `Bentrok guru ${existing.guru_nama} sedang mengajar di ${kName} (${formatJamDisplay(existing.jam)})`
        );
      }
      if (targetRuang && existing.ruang.trim().toLowerCase() === targetRuang) {
        hits.push(`Bentrok ruang ${existing.ruang} dipakai ${kName} (${formatJamDisplay(existing.jam)})`);
      }
    });
    return hits;
  }, [modalOpen, form, data.jadwal, editing, getKelasById]);

  const openCreate = (preset?: { hari?: Hari; jam?: string; kelas_id?: number; guru_nama?: string }) => {
    setEditing(null);
    const matchedGuru = preset?.guru_nama
      ? data.guru.find((g) => g.nama === preset.guru_nama)
      : data.guru[0];
    setForm({
      hari: preset?.hari ?? 'Senin',
      jam: preset?.jam ?? '07.45–08.50',
      kelas_id: preset?.kelas_id
        ? String(preset.kelas_id)
        : data.kelas[0]
          ? String(data.kelas[0].id)
          : '',
      mapel: matchedGuru?.mapel ?? MAPEL_LIST[0],
      guru_nama: preset?.guru_nama ?? data.guru[0]?.nama ?? '',
      ruang: '',
    });
    setModalOpen(true);
  };

  const openEdit = (j: Jadwal) => {
    setEditing(j);
    setForm({
      hari: j.hari,
      jam: j.jam,
      kelas_id: String(j.kelas_id),
      mapel: j.mapel,
      guru_nama: j.guru_nama,
      ruang: j.ruang || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (conflicts.length > 0) {
      showToast(`Tidak dapat menyimpan: ${conflicts[0]}`, 'error');
      return;
    }

    const parsed = jadwalSchema.safeParse({
      ...form,
      kelas_id: Number(form.kelas_id),
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali jadwal.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateRow('jadwal', editing.id, parsed.data);
        showToast('Jadwal berhasil diperbarui.');
      } else {
        await insertRow('jadwal', parsed.data);
        showToast('Jadwal berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('jadwal', deleting.id);
      showToast('Jadwal berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus jadwal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const showMyScheduleView = pageTab === 'jadwal_saya' && !isReadOnlySupervisor;
  const showAllScheduleView = pageTab === 'seluruh_jadwal';
  const showManagerView = editable && pageTab === 'kelola';

  const gridSlotsMy = useMemo(() => getGridSlotsForSchedules(myJadwal), [myJadwal]);
  const slotModeMy: '2jp' | '1jp' = gridSlotsMy.length > 4 ? '1jp' : '2jp';

  const gridSlotsAll = useMemo(() => getGridSlotsForSchedules(data.jadwal), [data.jadwal]);
  const slotModeAll: '2jp' | '1jp' = gridSlotsAll.length > 4 ? '1jp' : '2jp';

  const filteredCards = useMemo(() => {
    return data.jadwal.filter((j) => {
      const matchH = filterHari === 'Semua' || j.hari === filterHari;
      const matchK = !selectedKelasId || String(j.kelas_id) === selectedKelasId;
      return matchH && matchK;
    });
  }, [data.jadwal, filterHari, selectedKelasId]);

  const allSearchLower = allSearch.trim().toLowerCase();
  const filteredAllByDay = useMemo(() => {
    return data.jadwal.filter((j) => {
      if (j.hari !== allHari) return false;
      if (!allSearchLower) return true;
      const kName = (kelasNameById.get(j.kelas_id) ?? '').toLowerCase();
      return (
        j.mapel.toLowerCase().includes(allSearchLower) ||
        j.guru_nama.toLowerCase().includes(allSearchLower) ||
        kName.includes(allSearchLower)
      );
    });
  }, [data.jadwal, allHari, allSearchLower, kelasNameById]);

  const renderLegend = () => (
    <div
      className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t"
      style={{ borderColor: 'var(--row-divider)' }}
    >
      <div className="flex flex-wrap items-center gap-3.5">
        {RUMPUN_LIST.map((rk) => {
          const meta = RUMPUN_META[rk];
          return (
            <div
              key={rk}
              className="inline-flex items-center gap-2 text-xs font-bold"
              style={{ color: 'var(--ink-muted)' }}
              title={meta.description}
            >
              <span
                className={`${meta.cardClass} w-3.5 h-3.5 rounded-md inline-block shrink-0`}
              />
              <span>{meta.label}</span>
            </div>
          );
        })}
      </div>
      <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
        {showAllScheduleView
          ? 'Gunakan filter Per Kelas atau Per Hari untuk menelusuri seluruh jadwal X.1–XII.3.'
          : 'Klik kotak berwarna untuk membuka Jurnal dan Presensi atau mengedit slot.'}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            {showMyScheduleView
              ? 'Jadwal Saya'
              : showAllScheduleView
                ? 'Seluruh Jadwal Pelajaran'
                : 'Kelola & Buat Jadwal'}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {showMyScheduleView
              ? `${myTotalJp} jam pelajaran per pekan. Pilih jam hari ini saat waktu mengajar untuk mengisi jurnal dan presensi.`
              : showAllScheduleView
                ? `Jadwal lengkap seluruh rombel ${sortedKelas[0]?.nama_kelas ?? 'X.1'} s.d. ${sortedKelas[sortedKelas.length - 1]?.nama_kelas ?? 'XII.3'} (${data.jadwal.length} slot aktif).`
                : 'Susun jadwal KBM bebas bentrok untuk seluruh kelas dan terbitkan langsung ke halaman Jadwal Saya guru.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tab Pilihan Atas */}
          {!isReadOnlySupervisor && (
            <div className="glass-pill p-1 rounded-full inline-flex flex-wrap items-center gap-1">
              {editable && (
                <button
                  type="button"
                  onClick={() => setPageTab('kelola')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    pageTab === 'kelola' ? 'btn-brand' : 'hover:opacity-80'
                  }`}
                  style={pageTab === 'kelola' ? undefined : { color: 'var(--ink-muted)' }}
                >
                  Kelola &amp; Buat Jadwal
                </button>
              )}
              {(isTeacherCapable || !editable) && (
                <button
                  type="button"
                  onClick={() => setPageTab('jadwal_saya')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    pageTab === 'jadwal_saya' ? 'btn-brand' : 'hover:opacity-80'
                  }`}
                  style={pageTab === 'jadwal_saya' ? undefined : { color: 'var(--ink-muted)' }}
                >
                  Jadwal Saya
                </button>
              )}
              <button
                type="button"
                onClick={() => setPageTab('seluruh_jadwal')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  pageTab === 'seluruh_jadwal' ? 'btn-brand' : 'hover:opacity-80'
                }`}
                style={pageTab === 'seluruh_jadwal' ? undefined : { color: 'var(--ink-muted)' }}
              >
                Seluruh Jadwal
              </button>
            </div>
          )}

          {editable && pageTab === 'kelola' && (
            <>
              <button
                type="button"
                onClick={() => setAutoOpen(true)}
                className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Buat Jadwal Otomatis
              </button>
              <button
                type="button"
                onClick={() => openCreate()}
                className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" /> Tambah Manual
              </button>
            </>
          )}
        </div>
      </div>

      {/* =====================================================================
          TAMPILAN 1: "JADWAL SAYA" (GRID MATRIX MINGGUAN PREMIUM)
         ===================================================================== */}
      {showMyScheduleView && (
        <div className="glass-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
              <CalendarDays className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
              <span className="tabular-nums">
                {myJadwal.length} sesi mengajar • {myTotalJp} JP / pekan
              </span>
            </div>
            <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
              {myJadwal.filter((j) => jurnalTodayByJadwal.has(j.id)).length} Terisi hari ini
            </span>
          </div>

          {myJadwal.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Belum ada jadwal mengajar terbit"
              description="Hubungi Waka Kurikulum untuk menerbitkan jadwal pelajaran Anda."
            />
          ) : (
            <div
              className="overflow-x-auto rounded-2xl border -mx-1 sm:mx-0"
              style={{ borderColor: 'var(--row-divider)' }}
            >
              <table className="w-full border-collapse min-w-[820px]">
                <thead>
                  <tr
                    className="text-[11px] uppercase tracking-wider"
                    style={{ background: 'var(--table-head-bg)', color: 'var(--ink-muted)' }}
                  >
                    <th
                      className="py-3 px-3.5 text-left font-bold sticky left-0 z-10 w-[138px] border-r"
                      style={{ background: 'var(--table-head-bg)', borderColor: 'var(--row-divider)' }}
                    >
                      Jam Pelajaran
                    </th>
                    {HARI_LIST.map((hari) => {
                      const isToday = todayHari === hari;
                      return (
                        <th
                          key={hari}
                          className="py-3 px-2.5 text-center font-bold min-w-[116px]"
                          style={isToday ? { color: 'var(--brand)', background: 'rgba(124, 92, 240, 0.08)' } : undefined}
                        >
                          {hari}
                          {isToday && (
                            <span className="block text-[9px] font-extrabold tracking-normal normal-case opacity-90">
                              Hari Ini
                            </span>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {/* Baris Pembiasaan Pagi */}
                  <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                    <td
                      className="py-2 px-3.5 sticky left-0 z-10 align-middle border-r"
                      style={{
                        background: 'rgba(16, 185, 129, 0.12)',
                        borderColor: 'var(--row-divider)',
                      }}
                    >
                      <div className="text-[11px] font-extrabold text-emerald-700">Pembiasaan</div>
                      <div className="text-[10px] font-mono tabular-nums text-emerald-700/80">
                        {PEMBIASAAN_JAM}
                      </div>
                    </td>
                    {HARI_LIST.map((hari) => (
                      <td
                        key={`pemb-${hari}`}
                        className="px-2 py-2 text-center text-[10.5px] font-bold text-emerald-700"
                        style={{ background: 'rgba(16, 185, 129, 0.08)' }}
                      >
                        {PEMBIASAAN_BY_DAY[hari]}
                      </td>
                    ))}
                  </tr>

                  {gridSlotsMy.map((slot, slotIdx) => {
                    const breakAfter = slotModeMy === '2jp' ? ISTIRAHAT_AFTER_SLOT_2JP[slotIdx] : undefined;
                    return (
                      <Fragment key={slot.key}>
                        <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                          <td
                            className="py-3 px-3.5 sticky left-0 z-10 align-middle border-r"
                            style={{
                              background: 'var(--surface-strong)',
                              borderColor: 'var(--row-divider)',
                            }}
                          >
                            <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                              {slot.label}
                            </div>
                            <div
                              className="text-[11px] font-mono tabular-nums mt-0.5"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {slot.jam}
                            </div>
                          </td>

                          {HARI_LIST.map((hari) => {
                            const cellItems = myJadwal.filter(
                              (j) =>
                                j.hari === hari &&
                                matchJadwalToSlotIndex(j.jam, slotModeMy) === slotIdx
                            );

                            if (cellItems.length === 0) {
                              if (isSabtuEkstrakurikuler(hari, slotIdx, slotModeMy)) {
                                return (
                                  <td key={hari} className="p-2 align-top">
                                    <div
                                      className="h-[84px] rounded-2xl border border-amber-500/30 flex items-center justify-center text-[11px] font-bold text-amber-700 text-center px-2"
                                      style={{ background: 'rgba(245, 158, 11, 0.1)' }}
                                    >
                                      Ekstrakurikuler
                                    </div>
                                  </td>
                                );
                              }
                              if (!isSlotActiveOnDay(hari, slotIdx, slotModeMy)) {
                                return (
                                  <td key={hari} className="p-2 align-top">
                                    <div
                                      className="h-[84px] rounded-2xl flex items-center justify-center text-[10.5px] font-semibold"
                                      style={{
                                        background: 'var(--surface-subtle)',
                                        color: 'var(--ink-soft)',
                                      }}
                                    >
                                      Selesai KBM
                                    </div>
                                  </td>
                                );
                              }
                              return (
                                <td key={hari} className="p-2 align-top">
                                  <div className="schedule-empty-cell h-[84px] rounded-2xl flex items-center justify-center text-[11px] font-semibold">
                                    Kosong
                                  </div>
                                </td>
                              );
                            }

                            return (
                              <td key={hari} className="p-2 align-top space-y-1.5">
                                {cellItems.map((j) => {
                                  const rumpun = RUMPUN_META[getMapelRumpun(j.mapel)];
                                  const kelasNama = getKelasById(j.kelas_id)?.nama_kelas ?? '-';
                                  const isDone = jurnalTodayByJadwal.has(j.id);
                                  const normalizedJam = formatJamDisplay(j.jam);
                                  const isSpecialJam = normalizedJam !== slot.jam;
                                  const isTodayCell = todayHari === hari;
                                  const win = isTodayCell
                                    ? getJurnalTimeWindow(j, todayHari, nowWibMin, canOverrideTime)
                                    : null;
                                  const statusText = isDone
                                    ? 'Terisi'
                                    : win
                                      ? win.status === 'aktif'
                                        ? `Buka s.d. ${win.deadlineLabel}`
                                        : win.status === 'belum_mulai'
                                          ? `Buka ${win.openLabel}`
                                          : 'Terlewat'
                                      : 'Belum diisi';
                                  const pillClass = isDone
                                    ? 'bg-emerald-600 text-white'
                                    : win?.status === 'aktif'
                                      ? 'bg-emerald-600 text-white'
                                      : win?.status === 'terlewat'
                                        ? 'bg-rose-600/85 text-white'
                                        : 'bg-black/10 text-current';
                                  return (
                                    <button
                                      key={j.id}
                                      type="button"
                                      onClick={() => onSelectJadwalForJurnal?.(j.id)}
                                      className={`${rumpun.cardClass} w-full min-h-[84px] p-2.5 rounded-2xl text-left flex flex-col justify-between gap-1.5 hover:brightness-95 active:scale-[0.985] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]`}
                                    >
                                      <div className="min-w-0">
                                        <div className="text-xs font-extrabold leading-tight truncate">
                                          {kelasNama}
                                        </div>
                                        <div className="schedule-card-sub text-[10.5px] font-semibold truncate mt-0.5">
                                          {j.mapel}
                                        </div>
                                        {isSpecialJam && (
                                          <div className="text-[9.5px] font-mono font-bold mt-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 inline-block tabular-nums">
                                            {normalizedJam}
                                          </div>
                                        )}
                                      </div>
                                      <div className="flex items-center justify-between gap-1">
                                        <span
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tabular-nums ${pillClass}`}
                                        >
                                          {isDone ? (
                                            <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                                          ) : (
                                            <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                                          )}
                                          {statusText}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </td>
                            );
                          })}
                        </tr>

                        {breakAfter && (
                          <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                            <td
                              colSpan={7}
                              className="py-1.5 px-3.5 text-center text-[11px] font-bold tracking-wide"
                              style={{
                                background: 'rgba(245, 158, 11, 0.1)',
                                color: '#b45309',
                              }}
                            >
                              {breakAfter.label} • {breakAfter.jam}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {renderLegend()}
        </div>
      )}

      {/* =====================================================================
          TAMPILAN 2: "SELURUH JADWAL" (X.1 s.d. XII.3 — FILTER KELAS / HARI)
         ===================================================================== */}
      {showAllScheduleView && (
        <div className="glass-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="glass-pill p-1 rounded-full inline-flex items-center gap-1 self-start">
              <button
                type="button"
                onClick={() => setAllViewMode('per_kelas')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  allViewMode === 'per_kelas' ? 'btn-brand' : 'hover:opacity-80'
                }`}
                style={allViewMode === 'per_kelas' ? undefined : { color: 'var(--ink-muted)' }}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" /> Per Kelas
              </button>
              <button
                type="button"
                onClick={() => setAllViewMode('per_hari')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  allViewMode === 'per_hari' ? 'btn-brand' : 'hover:opacity-80'
                }`}
                style={allViewMode === 'per_hari' ? undefined : { color: 'var(--ink-muted)' }}
              >
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" /> Per Hari
              </button>
            </div>

            {allViewMode === 'per_hari' && (
              <div className="relative w-full md:w-72">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ink-soft)' }}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={allSearch}
                  onChange={(e) => setAllSearch(e.target.value)}
                  placeholder="Cari guru, mapel, kelas…"
                  aria-label="Cari jadwal"
                  className="glass-input w-full pl-9 pr-4 py-2 rounded-full text-xs font-medium"
                />
              </div>
            )}
          </div>

          {allViewMode === 'per_kelas' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {sortedKelas.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setAllKelasId(String(k.id))}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      activeAllKelasId === k.id ? 'btn-brand' : 'glass-pill hover:brightness-95'
                    }`}
                  >
                    {k.nama_kelas}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                <table className="w-full border-collapse min-w-[820px]">
                  <thead>
                    <tr
                      className="text-[11px] uppercase tracking-wider"
                      style={{ background: 'var(--table-head-bg)', color: 'var(--ink-muted)' }}
                    >
                      <th
                        className="py-3 px-3.5 text-left font-bold sticky left-0 z-10 w-[138px] border-r"
                        style={{ background: 'var(--table-head-bg)', borderColor: 'var(--row-divider)' }}
                      >
                        Jam Pelajaran
                      </th>
                      {HARI_LIST.map((hari) => {
                        const isToday = todayHari === hari;
                        return (
                          <th
                            key={`all-${hari}`}
                            className="py-3 px-2.5 text-center font-bold min-w-[116px]"
                            style={isToday ? { color: 'var(--brand)', background: 'rgba(124, 92, 240, 0.08)' } : undefined}
                          >
                            {hari}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                      <td
                        className="py-2 px-3.5 sticky left-0 z-10 align-middle border-r"
                        style={{ background: 'rgba(16, 185, 129, 0.12)', borderColor: 'var(--row-divider)' }}
                      >
                        <div className="text-[11px] font-extrabold text-emerald-700">Pembiasaan</div>
                        <div className="text-[10px] font-mono tabular-nums text-emerald-700/80">
                          {PEMBIASAAN_JAM}
                        </div>
                      </td>
                      {HARI_LIST.map((hari) => (
                        <td
                          key={`allpemb-${hari}`}
                          className="px-2 py-2 text-center text-[10.5px] font-bold text-emerald-700"
                          style={{ background: 'rgba(16, 185, 129, 0.08)' }}
                        >
                          {PEMBIASAAN_BY_DAY[hari]}
                        </td>
                      ))}
                    </tr>
                    {gridSlotsAll.map((slot, slotIdx) => {
                      const breakAfter = slotModeAll === '2jp' ? ISTIRAHAT_AFTER_SLOT_2JP[slotIdx] : undefined;
                      return (
                        <Fragment key={`allslot-${slot.key}`}>
                          <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                            <td
                              className="py-3 px-3.5 sticky left-0 z-10 align-middle border-r"
                              style={{ background: 'var(--surface-strong)', borderColor: 'var(--row-divider)' }}
                            >
                              <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                                {slot.label}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                                {slot.jam}
                              </div>
                            </td>
                            {HARI_LIST.map((hari) => {
                              const cellItems = data.jadwal.filter(
                                (j) =>
                                  j.kelas_id === activeAllKelasId &&
                                  j.hari === hari &&
                                  matchJadwalToSlotIndex(j.jam, slotModeAll) === slotIdx
                              );
                              if (cellItems.length === 0) {
                                if (isSabtuEkstrakurikuler(hari, slotIdx, slotModeAll)) {
                                  return (
                                    <td key={`allc-${hari}`} className="p-2 align-top">
                                      <div
                                        className="h-[78px] rounded-2xl border border-amber-500/30 flex items-center justify-center text-[11px] font-bold text-amber-700 text-center px-2"
                                        style={{ background: 'rgba(245, 158, 11, 0.1)' }}
                                      >
                                        Ekstrakurikuler
                                      </div>
                                    </td>
                                  );
                                }
                                if (!isSlotActiveOnDay(hari, slotIdx, slotModeAll)) {
                                  return (
                                    <td key={`allc-${hari}`} className="p-2 align-top">
                                      <div
                                        className="h-[78px] rounded-2xl flex items-center justify-center text-[10.5px] font-semibold"
                                        style={{ background: 'var(--surface-subtle)', color: 'var(--ink-soft)' }}
                                      >
                                        Selesai KBM
                                      </div>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={`allc-${hari}`} className="p-2 align-top">
                                    <div className="schedule-empty-cell h-[78px] rounded-2xl flex items-center justify-center text-[11px] font-semibold">
                                      Kosong
                                    </div>
                                  </td>
                                );
                              }
                              return (
                                <td key={`allc-${hari}`} className="p-2 align-top space-y-1.5">
                                  {cellItems.map((j) => {
                                    const rumpun = RUMPUN_META[getMapelRumpun(j.mapel)];
                                    const normalizedJam = formatJamDisplay(j.jam);
                                    const isSpecialJam = normalizedJam !== slot.jam;
                                    return (
                                      <div
                                        key={j.id}
                                        className={`${rumpun.cardClass} min-h-[78px] p-2.5 rounded-2xl flex flex-col justify-between gap-1`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-extrabold leading-tight truncate">
                                            {j.mapel}
                                          </div>
                                          <div className="schedule-card-sub text-[10.5px] font-semibold truncate mt-0.5">
                                            {j.guru_nama}
                                          </div>
                                          {isSpecialJam && (
                                            <div className="text-[9.5px] font-mono font-bold mt-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 inline-block tabular-nums">
                                              {normalizedJam}
                                            </div>
                                          )}
                                        </div>
                                        <div className="schedule-card-sub text-[10px] font-mono truncate">
                                          {j.ruang || '-'}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </td>
                              );
                            })}
                          </tr>
                          {breakAfter && (
                            <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                              <td
                                colSpan={7}
                                className="py-1.5 px-3.5 text-center text-[11px] font-bold tracking-wide"
                                style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#b45309' }}
                              >
                                {breakAfter.label} • {breakAfter.jam}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {HARI_LIST.map((hari) => (
                  <button
                    key={`allday-${hari}`}
                    type="button"
                    onClick={() => setAllHari(hari)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      allHari === hari ? 'btn-brand' : 'glass-pill hover:brightness-95'
                    }`}
                  >
                    {hari}
                    {todayHari === hari ? ' •' : ''}
                  </button>
                ))}
              </div>

              {filteredAllByDay.length === 0 ? (
                <EmptyState
                  title="Tidak ada jadwal yang cocok"
                  description="Ubah kata kunci pencarian atau pilih hari lain."
                />
              ) : (
                <div className="space-y-4">
                  {/* Tampilan Per Hari: Dikelompokkan per Slot Jam (nyaman di HP & desktop) */}
                  {gridSlotsAll.map((slot, slotIdx) => {
                    if (!isSlotActiveOnDay(allHari, slotIdx, slotModeAll)) {
                      if (isSabtuEkstrakurikuler(allHari, slotIdx, slotModeAll) && slotIdx === 1) {
                        return (
                          <div
                            key={`sabtu-ekstra-${slot.key}`}
                            className="p-3.5 rounded-2xl border border-amber-500/30 text-xs font-bold text-amber-700 text-center"
                            style={{ background: 'rgba(245, 158, 11, 0.1)' }}
                          >
                            Setelah Jam 1–2 (Sabtu): Kegiatan Ekstrakurikuler
                          </div>
                        );
                      }
                      return null;
                    }
                    const itemsInSlot = filteredAllByDay
                      .filter((j) => matchJadwalToSlotIndex(j.jam, slotModeAll) === slotIdx)
                      .sort((a, b) => a.kelas_id - b.kelas_id);
                    if (itemsInSlot.length === 0) return null;

                    return (
                      <div key={`daygroup-${slot.key}`} className="space-y-2">
                        <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                          <span className="glass-pill px-3 py-1 rounded-full tabular-nums">
                            {slot.label} • {slot.jam}
                          </span>
                          <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                            {itemsInSlot.length} kelas
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {itemsInSlot.map((j) => {
                            const rumpun = RUMPUN_META[getMapelRumpun(j.mapel)];
                            const kName = kelasNameById.get(j.kelas_id) ?? '-';
                            const normalizedJam = formatJamDisplay(j.jam);
                            const isSpecialJam = normalizedJam !== slot.jam;
                            return (
                              <div
                                key={j.id}
                                className={`${rumpun.cardClass} p-3 rounded-2xl flex flex-col justify-between gap-1`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold">{kName}</span>
                                  <span className="schedule-card-sub text-[10px] font-mono tabular-nums">
                                    {isSpecialJam ? normalizedJam : j.ruang || '-'}
                                  </span>
                                </div>
                                <div className="text-xs font-bold leading-snug truncate">
                                  {j.mapel}
                                </div>
                                <div className="schedule-card-sub text-[10.5px] font-semibold truncate">
                                  {j.guru_nama}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {renderLegend()}
        </div>
      )}

      {/* =====================================================================
          TAMPILAN 3: KELOLA & BUAT JADWAL (WAKA KURIKULUM & ADMIN)
         ===================================================================== */}
      {showManagerView && (
        <div className="glass-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Status Analisis Bentrok Global */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold tabular-nums border ${
                  globalAnalysis.conflictCount === 0
                    ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35'
                    : 'bg-rose-500/15 text-rose-600 border-rose-500/35'
                }`}
              >
                {globalAnalysis.conflictCount === 0 ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Analisis Bentrok: {globalAnalysis.conflictCount} Kres
              </span>
              <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
                {data.jadwal.length} Slot Aktif
              </span>
            </div>

            {/* Switch Mode Pratinjau */}
            <div className="glass-pill p-1 rounded-full inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setManagerView('matrix_kelas')}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  managerView === 'matrix_kelas' ? 'btn-brand' : 'hover:bg-[var(--surface-hover)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" /> Per Kelas
              </button>
              <button
                type="button"
                onClick={() => setManagerView('matrix_guru')}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  managerView === 'matrix_guru' ? 'btn-brand' : 'hover:bg-[var(--surface-hover)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" /> Per Guru
              </button>
              <button
                type="button"
                onClick={() => setManagerView('kartu')}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  managerView === 'kartu' ? 'btn-brand' : 'hover:bg-[var(--surface-hover)]'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" /> Daftar
              </button>
            </div>
          </div>

          {/* Matrix Per Kelas */}
          {managerView === 'matrix_kelas' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {data.kelas.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setSelectedKelasId(String(k.id))}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        activeKelasId === k.id ? 'btn-brand' : 'glass-pill hover:brightness-95'
                      }`}
                    >
                      {k.nama_kelas}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                <table className="w-full border-collapse min-w-[820px]">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider" style={{ background: 'var(--table-head-bg)', color: 'var(--ink-muted)' }}>
                      <th
                        className="py-3 px-3.5 text-left font-bold sticky left-0 z-10 w-[138px] border-r"
                        style={{ background: 'var(--table-head-bg)', borderColor: 'var(--row-divider)' }}
                      >
                        Jam Pelajaran
                      </th>
                      {HARI_LIST.map((hari) => (
                        <th key={hari} className="py-3 px-2.5 text-center font-bold min-w-[116px]">
                          {hari}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                      <td
                        className="py-2 px-3.5 sticky left-0 z-10 align-middle border-r"
                        style={{ background: 'rgba(16, 185, 129, 0.12)', borderColor: 'var(--row-divider)' }}
                      >
                        <div className="text-[11px] font-extrabold text-emerald-700">Pembiasaan</div>
                        <div className="text-[10px] font-mono tabular-nums text-emerald-700/80">
                          {PEMBIASAAN_JAM}
                        </div>
                      </td>
                      {HARI_LIST.map((hari) => (
                        <td
                          key={`mpemb-${hari}`}
                          className="px-2 py-2 text-center text-[10.5px] font-bold text-emerald-700"
                          style={{ background: 'rgba(16, 185, 129, 0.08)' }}
                        >
                          {PEMBIASAAN_BY_DAY[hari]}
                        </td>
                      ))}
                    </tr>
                    {gridSlotsAll.map((slot, slotIdx) => {
                      const breakAfter = slotModeAll === '2jp' ? ISTIRAHAT_AFTER_SLOT_2JP[slotIdx] : undefined;
                      return (
                        <Fragment key={slot.key}>
                          <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                            <td
                              className="py-3 px-3.5 sticky left-0 z-10 align-middle border-r"
                              style={{ background: 'var(--surface-strong)', borderColor: 'var(--row-divider)' }}
                            >
                              <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                                {slot.label}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                                {slot.jam}
                              </div>
                            </td>
                            {HARI_LIST.map((hari) => {
                              const cellItems = data.jadwal.filter(
                                (j) =>
                                  j.kelas_id === activeKelasId &&
                                  j.hari === hari &&
                                  matchJadwalToSlotIndex(j.jam, slotModeAll) === slotIdx
                              );

                              if (cellItems.length === 0) {
                                if (isSabtuEkstrakurikuler(hari, slotIdx, slotModeAll)) {
                                  return (
                                    <td key={hari} className="p-2 align-top">
                                      <div
                                        className="h-[78px] rounded-2xl border border-amber-500/30 flex items-center justify-center text-[11px] font-bold text-amber-700 text-center px-2"
                                        style={{ background: 'rgba(245, 158, 11, 0.1)' }}
                                      >
                                        Ekstrakurikuler
                                      </div>
                                    </td>
                                  );
                                }
                                if (!isSlotActiveOnDay(hari, slotIdx, slotModeAll)) {
                                  return (
                                    <td key={hari} className="p-2 align-top">
                                      <div
                                        className="h-[78px] rounded-2xl flex items-center justify-center text-[10.5px] font-semibold"
                                        style={{ background: 'var(--surface-subtle)', color: 'var(--ink-soft)' }}
                                      >
                                        Selesai KBM
                                      </div>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={hari} className="p-2 align-top">
                                    {editable ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openCreate({
                                            hari,
                                            jam: slot.jam,
                                            kelas_id: activeKelasId ?? undefined,
                                          })
                                        }
                                        className="schedule-empty-cell w-full h-[78px] rounded-2xl flex items-center justify-center text-[11px] font-semibold hover:brightness-95 transition cursor-pointer"
                                        title={`Tambah jadwal ${hari} ${slot.jam}`}
                                      >
                                        + Kosong
                                      </button>
                                    ) : (
                                      <div className="schedule-empty-cell h-[78px] rounded-2xl flex items-center justify-center text-[11px] font-semibold">
                                        Kosong
                                      </div>
                                    )}
                                  </td>
                                );
                              }

                              return (
                                <td key={hari} className="p-2 align-top space-y-1.5">
                                  {cellItems.map((j) => {
                                    const rumpun = RUMPUN_META[getMapelRumpun(j.mapel)];
                                    const normalizedJam = formatJamDisplay(j.jam);
                                    const isSpecialJam = normalizedJam !== slot.jam;
                                    return (
                                      <div
                                        key={j.id}
                                        className={`${rumpun.cardClass} min-h-[78px] p-2.5 rounded-2xl flex flex-col justify-between gap-1`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-extrabold leading-tight truncate">
                                            {j.mapel}
                                          </div>
                                          <div className="schedule-card-sub text-[10.5px] font-semibold truncate mt-0.5">
                                            {j.guru_nama}
                                          </div>
                                          {isSpecialJam && (
                                            <div className="text-[9.5px] font-mono font-bold mt-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 inline-block tabular-nums">
                                              {normalizedJam}
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex items-center justify-between gap-1 pt-0.5">
                                          <span className="schedule-card-sub text-[10px] font-mono truncate">
                                            {j.ruang || '-'}
                                          </span>
                                          {editable && (
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => openEdit(j)}
                                                aria-label="Edit slot jadwal"
                                                className="p-1 rounded-lg bg-white/55 hover:bg-white/85 text-slate-800 cursor-pointer"
                                              >
                                                <Edit3 className="w-3 h-3" aria-hidden="true" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setDeleting(j)}
                                                aria-label="Hapus slot jadwal"
                                                className="p-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-700 cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </td>
                              );
                            })}
                          </tr>
                          {breakAfter && (
                            <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                              <td
                                colSpan={7}
                                className="py-1.5 px-3.5 text-center text-[11px] font-bold tracking-wide"
                                style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#b45309' }}
                              >
                                {breakAfter.label} • {breakAfter.jam}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Matrix Per Guru */}
          {managerView === 'matrix_guru' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="manager-guru-select"
                  className="text-xs font-bold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Pilih Guru:
                </label>
                <select
                  id="manager-guru-select"
                  value={activeGuruNama}
                  onChange={(e) => setSelectedGuru(e.target.value)}
                  className="glass-input px-4 py-2 rounded-full text-xs font-bold"
                >
                  {data.guru.map((g) => {
                    const jp = data.jadwal
                      .filter((j) => j.guru_nama.toLowerCase().trim() === g.nama.toLowerCase().trim())
                      .reduce((acc, j) => acc + estimateJpFromJam(j.jam), 0);
                    return (
                      <option key={g.id} value={g.nama}>
                        {g.nama} — {g.mapel} ({jp} JP)
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                <table className="w-full border-collapse min-w-[820px]">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider" style={{ background: 'var(--table-head-bg)', color: 'var(--ink-muted)' }}>
                      <th
                        className="py-3 px-3.5 text-left font-bold sticky left-0 z-10 w-[138px] border-r"
                        style={{ background: 'var(--table-head-bg)', borderColor: 'var(--row-divider)' }}
                      >
                        Jam Pelajaran
                      </th>
                      {HARI_LIST.map((hari) => (
                        <th key={hari} className="py-3 px-2.5 text-center font-bold min-w-[116px]">
                          {hari}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                      <td
                        className="py-2 px-3.5 sticky left-0 z-10 align-middle border-r"
                        style={{ background: 'rgba(16, 185, 129, 0.12)', borderColor: 'var(--row-divider)' }}
                      >
                        <div className="text-[11px] font-extrabold text-emerald-700">Pembiasaan</div>
                        <div className="text-[10px] font-mono tabular-nums text-emerald-700/80">
                          {PEMBIASAAN_JAM}
                        </div>
                      </td>
                      {HARI_LIST.map((hari) => (
                        <td
                          key={`gpemb-${hari}`}
                          className="px-2 py-2 text-center text-[10.5px] font-bold text-emerald-700"
                          style={{ background: 'rgba(16, 185, 129, 0.08)' }}
                        >
                          {PEMBIASAAN_BY_DAY[hari]}
                        </td>
                      ))}
                    </tr>
                    {gridSlotsAll.map((slot, slotIdx) => {
                      const breakAfter = slotModeAll === '2jp' ? ISTIRAHAT_AFTER_SLOT_2JP[slotIdx] : undefined;
                      return (
                        <Fragment key={slot.key}>
                          <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                            <td
                              className="py-3 px-3.5 sticky left-0 z-10 align-middle border-r"
                              style={{ background: 'var(--surface-strong)', borderColor: 'var(--row-divider)' }}
                            >
                              <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                                {slot.label}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                                {slot.jam}
                              </div>
                            </td>
                            {HARI_LIST.map((hari) => {
                              const cellItems = data.jadwal.filter(
                                (j) =>
                                  j.guru_nama === activeGuruNama &&
                                  j.hari === hari &&
                                  matchJadwalToSlotIndex(j.jam, slotModeAll) === slotIdx
                              );

                              if (cellItems.length === 0) {
                                if (isSabtuEkstrakurikuler(hari, slotIdx, slotModeAll)) {
                                  return (
                                    <td key={hari} className="p-2 align-top">
                                      <div
                                        className="h-[78px] rounded-2xl border border-amber-500/30 flex items-center justify-center text-[11px] font-bold text-amber-700 text-center px-2"
                                        style={{ background: 'rgba(245, 158, 11, 0.1)' }}
                                      >
                                        Ekstrakurikuler
                                      </div>
                                    </td>
                                  );
                                }
                                if (!isSlotActiveOnDay(hari, slotIdx, slotModeAll)) {
                                  return (
                                    <td key={hari} className="p-2 align-top">
                                      <div
                                        className="h-[78px] rounded-2xl flex items-center justify-center text-[10.5px] font-semibold"
                                        style={{ background: 'var(--surface-subtle)', color: 'var(--ink-soft)' }}
                                      >
                                        Selesai KBM
                                      </div>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={hari} className="p-2 align-top">
                                    <div className="schedule-empty-cell h-[78px] rounded-2xl flex items-center justify-center text-[11px] font-semibold">
                                      Kosong
                                    </div>
                                  </td>
                                );
                              }

                              return (
                                <td key={hari} className="p-2 align-top space-y-1.5">
                                  {cellItems.map((j) => {
                                    const rumpun = RUMPUN_META[getMapelRumpun(j.mapel)];
                                    const normalizedJam = formatJamDisplay(j.jam);
                                    const isSpecialJam = normalizedJam !== slot.jam;
                                    return (
                                      <div
                                        key={j.id}
                                        className={`${rumpun.cardClass} min-h-[78px] p-2.5 rounded-2xl flex flex-col justify-between gap-1`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-extrabold leading-tight truncate">
                                            {kelasNameById.get(j.kelas_id) ?? '-'}
                                          </div>
                                          <div className="schedule-card-sub text-[10.5px] font-semibold truncate mt-0.5">
                                            {j.mapel}
                                          </div>
                                          {isSpecialJam && (
                                            <div className="text-[9.5px] font-mono font-bold mt-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 inline-block tabular-nums">
                                              {normalizedJam}
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex items-center justify-between gap-1 pt-0.5">
                                          <span className="schedule-card-sub text-[10px] font-mono truncate">
                                            {j.ruang || '-'}
                                          </span>
                                          {editable && (
                                            <button
                                              type="button"
                                              onClick={() => openEdit(j)}
                                              aria-label="Edit slot jadwal"
                                              className="p-1 rounded-lg bg-white/55 hover:bg-white/85 text-slate-800 cursor-pointer"
                                            >
                                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </td>
                              );
                            })}
                          </tr>
                          {breakAfter && (
                            <tr className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                              <td
                                colSpan={7}
                                className="py-1.5 px-3.5 text-center text-[11px] font-bold tracking-wide"
                                style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#b45309' }}
                              >
                                {breakAfter.label} • {breakAfter.jam}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Daftar Kartu */}
          {managerView === 'kartu' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['Semua', ...HARI_LIST] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setFilterHari(h)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        filterHari === h ? 'btn-brand' : 'glass-pill hover:brightness-95'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
                <select
                  value={selectedKelasId}
                  onChange={(e) => setSelectedKelasId(e.target.value)}
                  className="glass-input px-4 py-2 rounded-full text-xs font-bold"
                >
                  <option value="">Semua Kelas</option>
                  {data.kelas.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                    </option>
                  ))}
                </select>
              </div>

              {filteredCards.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredCards.map((j) => {
                    const kelas = getKelasById(j.kelas_id);
                    const rumpun = RUMPUN_META[getMapelRumpun(j.mapel)];
                    return (
                      <div
                        key={j.id}
                        className={`${rumpun.cardClass} p-4 rounded-[22px] space-y-2`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/60 text-slate-900">
                            {j.hari}
                          </span>
                          <span className="schedule-card-sub text-xs font-bold tabular-nums">
                            {formatJamDisplay(j.jam)}
                          </span>
                        </div>
                        <h4 className="text-[15px] font-extrabold">{j.mapel}</h4>
                        <div className="schedule-card-sub text-xs font-semibold">
                          Guru: {j.guru_nama}
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-2 border-t border-current/15">
                          <span className="font-bold">
                            {kelas ? kelas.nama_kelas : '-'} • {j.ruang || '-'}
                          </span>
                          {editable && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEdit(j)}
                                className="p-1.5 rounded-lg bg-white/60 hover:bg-white/90 text-slate-800 cursor-pointer"
                                aria-label="Edit jadwal"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(j)}
                                className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-700 cursor-pointer"
                                aria-label="Hapus jadwal"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState title="Tidak ada jadwal pada filter ini" />
              )}
            </div>
          )}

          {renderLegend()}
        </div>
      )}

      {/* Modal Auto-Scheduler */}
      <AutoSchedulerModal open={autoOpen} onClose={() => setAutoOpen(false)} />

      {/* Modal Tambah / Edit Manual */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit / Geser Slot Jadwal' : 'Tambah Slot Jadwal Manual'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {conflicts.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-600 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                Terdeteksi Bentrok Jadwal!
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {conflicts.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="jadwal-hari" className="block text-xs font-bold text-[#6E6D86] mb-1">
                Hari
              </label>
              <select
                id="jadwal-hari"
                value={form.hari}
                onChange={(e) => setForm({ ...form, hari: e.target.value as Hari })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              >
                {HARI_LIST.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="jadwal-jam" className="block text-xs font-bold text-[#6E6D86] mb-1">
                Jam *
              </label>
              <input
                id="jadwal-jam"
                required
                list="canonical-jam-options"
                placeholder="07.45–08.50…"
                value={form.jam}
                onChange={(e) => setForm({ ...form, jam: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm tabular-nums"
              />
              <datalist id="canonical-jam-options">
                {CANONICAL_SLOTS_2JP.map((s) => (
                  <option key={s.key} value={s.jam}>
                    {s.label}
                  </option>
                ))}
              </datalist>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="jadwal-kelas" className="block text-xs font-bold text-[#6E6D86] mb-1">
                Kelas *
              </label>
              <select
                id="jadwal-kelas"
                required
                value={form.kelas_id}
                onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              >
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="jadwal-ruang" className="block text-xs font-bold text-[#6E6D86] mb-1">
                Ruang
              </label>
              <input
                id="jadwal-ruang"
                placeholder="R. 101…"
                value={form.ruang}
                onChange={(e) => setForm({ ...form, ruang: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="jadwal-mapel" className="block text-xs font-bold text-[#6E6D86] mb-1">
              Mata Pelajaran *
            </label>
            <input
              id="jadwal-mapel"
              required
              list="mapel-options"
              value={form.mapel}
              onChange={(e) => setForm({ ...form, mapel: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
            <datalist id="mapel-options">
              {MAPEL_LIST.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="jadwal-guru" className="block text-xs font-bold text-[#6E6D86] mb-1">
              Guru Pengampu *
            </label>
            <input
              id="jadwal-guru"
              required
              list="guru-options"
              value={form.guru_nama}
              onChange={(e) => setForm({ ...form, guru_nama: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
            <datalist id="guru-options">
              {data.guru.map((g) => (
                <option key={g.id} value={g.nama} />
              ))}
            </datalist>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || conflicts.length > 0}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Jadwal"
        message={`Hapus jadwal "${deleting?.mapel ?? ''}" (${deleting?.hari ?? ''} ${deleting?.jam ?? ''})?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
