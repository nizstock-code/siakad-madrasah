import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  Eye,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { csvCell, formatTanggalIndo, getHariFromISO } from '../lib/format';
import {
  formatJamDisplay,
  getJadwalForTeacher,
  getMapelRumpun,
  getSlotShortLabel,
  RUMPUN_META,
} from '../lib/scheduleUtils';
import { jurnalSchema } from '../lib/validation';
import type {
  JurnalMengajar,
  StatusAbsensi,
  StatusJurnalGuru,
} from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';

interface JurnalPageProps {
  initialJadwalId?: number | null;
}

const STATUS_GURU_OPTIONS: StatusJurnalGuru[] = [
  'Hadir',
  'Izin',
  'Sakit',
  'Tugas Luar',
  'Digantikan',
];

const QUICK_STATUS_PILLS: Array<{
  key: StatusAbsensi;
  code: string;
  label: string;
  activeClass: string;
}> = [
  {
    key: 'Hadir',
    code: 'H',
    label: 'Hadir',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
  },
  {
    key: 'Sakit',
    code: 'S',
    label: 'Sakit',
    activeClass: 'bg-violet-600 text-white border-violet-600 shadow-sm',
  },
  {
    key: 'Izin',
    code: 'I',
    label: 'Izin',
    activeClass: 'bg-sky-600 text-white border-sky-600 shadow-sm',
  },
  {
    key: 'Alpha',
    code: 'A',
    label: 'Alpa',
    activeClass: 'bg-rose-600 text-white border-rose-600 shadow-sm',
  },
  {
    key: 'Terlambat',
    code: 'T',
    label: 'Terlambat',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-sm',
  },
];

function formatShortDateNoYear(iso: string): string {
  const parts = String(iso).slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) return iso;
  return `${day} ${bulan[monthIdx]}`;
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
  const isSupervisor =
    hasRole('admin') || hasRole('kepsek') || hasRole('waka_kurikulum');
  const todayHari = useMemo(() => getHariFromISO(todayISO), [todayISO]);

  // Daftar slot resmi dari Waka Kurikulum (guru melihat miliknya; supervisor melihat semua atau miliknya)
  const selectableJadwal = useMemo(() => {
    const teacherSlots = getJadwalForTeacher(data.jadwal, profile, data.guru);
    const pool = isSupervisor && teacherSlots.length === 0 ? data.jadwal : isSupervisor ? data.jadwal : teacherSlots;
    const dayOrder = new Map<string, number>([
      ['Senin', 1],
      ['Selasa', 2],
      ['Rabu', 3],
      ['Kamis', 4],
      ['Jumat', 5],
      ['Sabtu', 6],
    ]);
    return [...pool].sort((a, b) => {
      const aToday = todayHari && a.hari === todayHari ? 0 : 1;
      const bToday = todayHari && b.hari === todayHari ? 0 : 1;
      if (aToday !== bToday) return aToday - bToday;
      const da = dayOrder.get(a.hari) ?? 9;
      const db = dayOrder.get(b.hari) ?? 9;
      if (da !== db) return da - db;
      return a.jam.localeCompare(b.jam);
    });
  }, [data.jadwal, data.guru, profile, isSupervisor, todayHari]);

  const [selectedJadwalId, setSelectedJadwalId] = useState<number | null>(
    initialJadwalId
  );

  // Sinkronkan saat guru datang dari klik kartu "Jadwal Saya" atau Dashboard
  useEffect(() => {
    if (initialJadwalId !== null && data.jadwal.some((j) => j.id === initialJadwalId)) {
      setSelectedJadwalId(initialJadwalId);
    }
  }, [initialJadwalId, data.jadwal]);

  // Pilih slot default (prioritas slot hari ini) bila belum ada pilihan
  const activeJadwal = useMemo(() => {
    if (selectedJadwalId !== null) {
      const found = selectableJadwal.find((j) => j.id === selectedJadwalId);
      if (found) return found;
      const globalFound = data.jadwal.find((j) => j.id === selectedJadwalId);
      if (globalFound) return globalFound;
    }
    if (todayHari) {
      const todaySlot = selectableJadwal.find((j) => j.hari === todayHari);
      if (todaySlot) return todaySlot;
    }
    return selectableJadwal[0] ?? null;
  }, [selectedJadwalId, selectableJadwal, data.jadwal, todayHari]);

  // Peta jurnal hari ini per jadwal_id
  const jurnalByJadwalToday = useMemo(() => {
    const map = new Map<number, JurnalMengajar>();
    data.jurnal_mengajar.forEach((jm) => {
      if (String(jm.tanggal).slice(0, 10) === todayISO && jm.jadwal_id) {
        map.set(jm.jadwal_id, jm);
      }
    });
    return map;
  }, [data.jurnal_mengajar, todayISO]);

  // Siswa aktif di kelas milik slot jadwal aktif
  const siswaKelas = useMemo(() => {
    if (!activeJadwal) return [];
    return data.siswa
      .filter((s) => s.kelas_id === activeJadwal.kelas_id && s.status === 'Aktif')
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data.siswa, activeJadwal]);

  // Cek apakah Wali Kelas SUDAH mengisi absensi kelas tersebut hari ini
  const existingAbsensiForClass = useMemo(() => {
    if (!activeJadwal) return [];
    return data.absensi.filter(
      (a) =>
        a.kelas_id === activeJadwal.kelas_id &&
        String(a.tanggal).slice(0, 10) === todayISO
    );
  }, [data.absensi, activeJadwal, todayISO]);

  const hasExistingAbsensi = existingAbsensiForClass.length > 0;

  // Hitung ringkasan absensi tersimpan di database untuk banner Kondisi B
  const savedAbsensiSummary = useMemo(() => {
    const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alpha: 0, Terlambat: 0 };
    existingAbsensiForClass.forEach((r) => {
      const key = r.status as StatusAbsensi;
      if (key in counts) counts[key] += 1;
    });
    return counts;
  }, [existingAbsensiForClass]);

  const [editingAbsensi, setEditingAbsensi] = useState(false);
  const [absensiDraft, setAbsensiDraft] = useState<Record<number, StatusAbsensi>>({});
  const [savingAbsensi, setSavingAbsensi] = useState(false);

  // Reset mode edit absensi saat berpindah slot jadwal
  useEffect(() => {
    setEditingAbsensi(false);
  }, [activeJadwal?.id]);

  // Sinkronkan draft absensi dengan data tersimpan (izin/sakit yg sudah tercatat terisi sendiri; lainnya default Hadir)
  useEffect(() => {
    const next: Record<number, StatusAbsensi> = {};
    siswaKelas.forEach((s) => {
      const rec = existingAbsensiForClass.find((a) => a.siswa_id === s.id);
      next[s.id] = rec ? rec.status : 'Hadir';
    });
    setAbsensiDraft(next);
  }, [siswaKelas, existingAbsensiForClass]);

  const liveAbsensiSummary = useMemo(() => {
    const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alpha: 0, Terlambat: 0 };
    siswaKelas.forEach((s) => {
      const st = absensiDraft[s.id] ?? 'Hadir';
      counts[st] += 1;
    });
    return counts;
  }, [siswaKelas, absensiDraft]);

  const autoAbsentString = useMemo(() => {
    if (siswaKelas.length === 0) return '';
    return siswaKelas
      .map((s) => {
        const rec = existingAbsensiForClass.find((a) => a.siswa_id === s.id);
        const st = rec ? rec.status : 'Hadir';
        if (st === 'Hadir') return null;
        return `${s.nama} (${st === 'Alpha' ? 'Alpa' : st})`;
      })
      .filter(Boolean)
      .join(', ');
  }, [siswaKelas, existingAbsensiForClass]);

  // Form Jurnal Mengajar inline (selalu terikat pada activeJadwal)
  const existingJurnal = activeJadwal ? jurnalByJadwalToday.get(activeJadwal.id) ?? null : null;
  const [materi, setMateri] = useState('');
  const [metode, setMetode] = useState('');
  const [catatan, setCatatan] = useState('');
  const [statusGuru, setStatusGuru] = useState<StatusJurnalGuru>('Hadir');
  const [siswaTidakHadir, setSiswaTidakHadir] = useState('');
  const [savingJurnal, setSavingJurnal] = useState(false);

  useEffect(() => {
    if (existingJurnal) {
      setMateri(existingJurnal.materi || '');
      setMetode(existingJurnal.metode || '');
      setCatatan(existingJurnal.catatan || '');
      setStatusGuru(existingJurnal.status_guru || 'Hadir');
      setSiswaTidakHadir(existingJurnal.siswa_tidak_hadir || autoAbsentString);
    } else {
      setMateri('');
      setMetode('');
      setCatatan('');
      setStatusGuru('Hadir');
      setSiswaTidakHadir(autoAbsentString);
    }
  }, [activeJadwal?.id, existingJurnal?.id, autoAbsentString]);

  const handleSaveAbsensiAndContinue = async () => {
    if (!activeJadwal) return;
    if (siswaKelas.length === 0) {
      setEditingAbsensi(false);
      return;
    }

    setSavingAbsensi(true);
    try {
      const rows = siswaKelas.map((s) => {
        const existingRec = existingAbsensiForClass.find((a) => a.siswa_id === s.id);
        return {
          tanggal: todayISO,
          siswa_id: s.id,
          kelas_id: activeJadwal.kelas_id,
          status: absensiDraft[s.id] ?? 'Hadir',
          keterangan: existingRec?.keterangan ?? '',
        };
      });
      await upsertAbsensiBatch(rows);

      // Update string siswa tidak hadir langsung dari draft terbaru
      const nonHadirText = siswaKelas
        .map((s) => {
          const st = absensiDraft[s.id] ?? 'Hadir';
          if (st === 'Hadir') return null;
          return `${s.nama} (${st === 'Alpha' ? 'Alpa' : st})`;
        })
        .filter(Boolean)
        .join(', ');
      setSiswaTidakHadir(nonHadirText);
      setEditingAbsensi(false);
      showToast('Presensi siswa berhasil disimpan. Silakan lanjut mengisi jurnal.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan presensi.', 'error');
    } finally {
      setSavingAbsensi(false);
    }
  };

  const handleSubmitJurnal = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeJadwal) return;

    const matchedGuru = data.guru.find(
      (g) => g.nama.toLowerCase().trim() === activeJadwal.guru_nama.toLowerCase().trim()
    );

    const parsed = jurnalSchema.safeParse({
      tanggal: todayISO,
      jadwal_id: activeJadwal.id,
      guru_id: matchedGuru ? matchedGuru.id : profile?.guru_id ?? null,
      guru_nama: activeJadwal.guru_nama || profile?.nama || '',
      kelas_id: activeJadwal.kelas_id,
      mapel: activeJadwal.mapel,
      jam_ke: activeJadwal.jam,
      materi,
      metode,
      catatan,
      status_guru: statusGuru,
      siswa_tidak_hadir: siswaTidakHadir,
    });

    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali isian jurnal.', 'error');
      return;
    }

    setSavingJurnal(true);
    try {
      if (existingJurnal) {
        await updateRow('jurnal_mengajar', existingJurnal.id, parsed.data);
        showToast('Jurnal mengajar berhasil diperbarui.');
      } else {
        await insertRow('jurnal_mengajar', parsed.data);
        showToast('Jurnal mengajar berhasil disimpan!');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan jurnal.', 'error');
    } finally {
      setSavingJurnal(false);
    }
  };

  // State Riwayat Jurnal Mengajar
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
    a.download = `Presensi_Jurnal_${todayISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Ekspor CSV presensi & jurnal berhasil diunduh.');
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

  const activeKelasName = activeJadwal ? getKelasById(activeJadwal.kelas_id)?.nama_kelas ?? '-' : '';
  const activeRumpun = activeJadwal ? RUMPUN_META[getMapelRumpun(activeJadwal.mapel)] : null;
  const showAttendanceCard = Boolean(
    editable && activeJadwal && (!hasExistingAbsensi || editingAbsensi)
  );

  return (
    <div className="space-y-5">
      {/* Header Halaman (TANPA tombol + Tambah Jurnal manual) */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            Presensi dan Jurnal
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {activeJadwal
              ? `${activeJadwal.mapel}, ${activeKelasName}. ${activeJadwal.hari}, ${formatShortDateNoYear(todayISO)}, ${formatJamDisplay(activeJadwal.jam)}.`
              : 'Pilih satu slot jadwal resmi dari Waka Kurikulum untuk mengisi presensi dan jurnal.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectableJadwal.length > 0 && (
            <div className="min-w-[240px] flex-1 sm:flex-none">
              <label htmlFor="jadwal-slot-selector" className="sr-only">
                Pilih slot jadwal mengajar
              </label>
              <select
                id="jadwal-slot-selector"
                value={activeJadwal?.id ?? ''}
                onChange={(e) => setSelectedJadwalId(Number(e.target.value))}
                className="glass-input w-full sm:w-auto sm:min-w-[280px] px-4 py-2.5 rounded-full text-xs font-bold"
              >
                {selectableJadwal.map((j) => {
                  const kName = getKelasById(j.kelas_id)?.nama_kelas ?? '-';
                  const done = jurnalByJadwalToday.has(j.id);
                  return (
                    <option key={j.id} value={j.id}>
                      {j.hari}, {getSlotShortLabel(j.jam)}, {kName} — {j.mapel} (
                      {done ? 'selesai' : 'belum'})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={exportCsv}
            className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* Empty State jika belum ada jadwal resmi */}
      {!activeJadwal && (
        <div className="glass-card p-8">
          <EmptyState
            icon={BookOpen}
            title="Belum ada jadwal mengajar resmi"
            description="Jurnal mengajar hanya dapat diisi berdasarkan slot jadwal yang diterbitkan oleh Waka Kurikulum."
          />
        </div>
      )}

      {/* =====================================================================
          ALUR CERDAS 2 TAHAP: ABSENSI -> JURNAL (KHUSUS PERAN PENGISI)
         ===================================================================== */}
      {editable && activeJadwal && (
        <section className="space-y-4">
          {/* Chip konteks slot terpilih */}
          {activeRumpun && (
            <div className="flex flex-wrap items-center gap-2">
              <span className={`${activeRumpun.cardClass} px-3 py-1 rounded-full text-[11px] font-extrabold`}>
                {activeJadwal.mapel} • {activeKelasName}
              </span>
              <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
                {activeJadwal.hari} • {formatJamDisplay(activeJadwal.jam)}
              </span>
              {activeJadwal.ruang && (
                <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold">
                  {activeJadwal.ruang}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold ${
                  existingJurnal
                    ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-700 border border-amber-500/30'
                }`}
              >
                {existingJurnal ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {existingJurnal ? 'Jurnal Terisi' : 'Belum Diisi'}
              </span>
            </div>
          )}

          {/* KONDISI A: Wali Kelas BELUM mengisi absen hari ini (atau user klik Lihat/Ubah Presensi) */}
          {showAttendanceCard && (
            <div className="glass-card p-5 sm:p-6 space-y-4 fade-in">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
                      <ClipboardCheck className="w-5 h-5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                      Kehadiran
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-700 border border-amber-500/30">
                      • Berlangsung
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] italic" style={{ color: 'var(--ink-muted)' }}>
                    Semua siswa dianggap hadir. Ubah yang tidak hadir saja, izin yang sudah tercatat
                    terisi sendiri.
                  </p>
                </div>

                {hasExistingAbsensi && editingAbsensi && (
                  <button
                    type="button"
                    onClick={() => setEditingAbsensi(false)}
                    className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-bold hover:brightness-95 cursor-pointer"
                  >
                    Tutup Ubah Presensi
                  </button>
                )}
              </div>

              {/* Daftar Siswa Bernomor Urut + 5 Pil Cepat H/S/I/A/T */}
              {siswaKelas.length === 0 ? (
                <EmptyState
                  title="Belum ada siswa aktif di kelas ini"
                  description="Tambahkan data siswa pada kelas terkait atau lanjutkan ke form jurnal."
                />
              ) : (
                <div
                  className="divide-y rounded-2xl border overflow-hidden"
                  style={{ borderColor: 'var(--row-divider)', background: 'var(--surface-subtle)' }}
                >
                  {siswaKelas.map((s, idx) => {
                    const currentStatus = absensiDraft[s.id] ?? 'Hadir';
                    return (
                      <div
                        key={s.id}
                        className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-7 h-7 rounded-xl text-[11.5px] font-extrabold flex items-center justify-center shrink-0 tabular-nums"
                            style={{
                              background: 'var(--surface-strong)',
                              color: 'var(--ink-muted)',
                            }}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div
                              className="text-sm font-bold truncate"
                              style={{ color: 'var(--ink)' }}
                            >
                              {s.nama}
                            </div>
                            <div
                              className="text-[11px] font-mono tabular-nums"
                              style={{ color: 'var(--ink-soft)' }}
                            >
                              NIS {s.nis}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1.5 shrink-0 pl-10 sm:pl-0"
                          role="group"
                          aria-label={`Status kehadiran ${s.nama}`}
                        >
                          {QUICK_STATUS_PILLS.map((pill) => {
                            const active = currentStatus === pill.key;
                            return (
                              <button
                                key={pill.key}
                                type="button"
                                aria-pressed={active}
                                aria-label={`${s.nama}: ${pill.label}`}
                                title={pill.label}
                                onClick={() =>
                                  setAbsensiDraft((prev) => ({ ...prev, [s.id]: pill.key }))
                                }
                                className={`w-9 h-9 rounded-full text-xs font-extrabold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                                  active
                                    ? pill.activeClass
                                    : 'glass-pill hover:brightness-95'
                                }`}
                              >
                                {pill.code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Footer Ringkasan Live & Tombol Lanjut isi jurnal */}
              <div
                className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: 'var(--row-divider)' }}
              >
                <div
                  className="text-xs sm:text-[13px] font-bold tabular-nums"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {liveAbsensiSummary.Hadir} hadir, {liveAbsensiSummary.Sakit} sakit,{' '}
                  {liveAbsensiSummary.Izin} izin, {liveAbsensiSummary.Alpha} alpa,{' '}
                  {liveAbsensiSummary.Terlambat} terlambat
                </div>

                <button
                  type="button"
                  disabled={savingAbsensi}
                  onClick={() => void handleSaveAbsensiAndContinue()}
                  className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
                >
                  <span>
                    {savingAbsensi
                      ? 'Menyimpan presensi…'
                      : hasExistingAbsensi
                        ? 'Simpan Presensi & Lanjut'
                        : 'Lanjut isi jurnal'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* KONDISI B: Wali Kelas SUDAH mengisi absen -> Banner info + Langsung Form Jurnal */}
          {!showAttendanceCard && (
            <div className="space-y-4 fade-in">
              <div
                className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  borderColor: 'rgba(16, 185, 129, 0.34)',
                  color: 'var(--ink)',
                }}
              >
                <div className="flex items-start gap-2.5 text-xs sm:text-[13px]">
                  <CheckCircle2
                    className="w-4.5 h-4.5 shrink-0 mt-0.5 text-emerald-500"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed tabular-nums">
                    Presensi hari ini sudah diisi oleh Wali Kelas ({savedAbsensiSummary.Hadir} hadir,{' '}
                    {savedAbsensiSummary.Sakit} sakit, {savedAbsensiSummary.Izin} izin,{' '}
                    {savedAbsensiSummary.Alpha} alpa
                    {savedAbsensiSummary.Terlambat > 0
                      ? `, ${savedAbsensiSummary.Terlambat} terlambat`
                      : ''}
                    )
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingAbsensi(true)}
                  className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center hover:brightness-95 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Lihat / Ubah Presensi
                </button>
              </div>

              {/* Form Jurnal Mengajar */}
              <form
                onSubmit={(e) => void handleSubmitJurnal(e)}
                className="glass-card p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--row-divider)' }}>
                  <div>
                    <h2 className="text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
                      <BookOpen className="w-5 h-5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                      Form Jurnal Mengajar
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      Terhubung otomatis ke slot {activeJadwal.hari}, {formatJamDisplay(activeJadwal.jam)} •{' '}
                      {activeKelasName} ({activeJadwal.mapel}).
                    </p>
                  </div>
                  <div className="w-full sm:w-44">
                    <label htmlFor="jurnal-status-guru" className="sr-only">
                      Status Kehadiran Guru
                    </label>
                    <select
                      id="jurnal-status-guru"
                      value={statusGuru}
                      onChange={(e) => setStatusGuru(e.target.value as StatusJurnalGuru)}
                      className="glass-input w-full px-3.5 py-2 rounded-full text-xs font-bold"
                    >
                      {STATUS_GURU_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          Guru: {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="jurnal-materi"
                    className="block text-xs font-bold mb-1.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Materi Pembelajaran *
                  </label>
                  <textarea
                    id="jurnal-materi"
                    required
                    rows={3}
                    value={materi}
                    onChange={(e) => setMateri(e.target.value)}
                    placeholder="Contoh: Persamaan Kuadrat & Penerapan Diskriminan…"
                    className="glass-input w-full px-4 py-3 rounded-2xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="jurnal-metode"
                      className="block text-xs font-bold mb-1.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Metode / Kegiatan
                    </label>
                    <input
                      id="jurnal-metode"
                      type="text"
                      value={metode}
                      onChange={(e) => setMetode(e.target.value)}
                      placeholder="Contoh: Diskusi kelompok, latihan soal, praktikum…"
                      className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="jurnal-absen-text"
                      className="block text-xs font-bold mb-1.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Ringkasan Siswa Tidak Hadir
                    </label>
                    <input
                      id="jurnal-absen-text"
                      type="text"
                      value={siswaTidakHadir}
                      onChange={(e) => setSiswaTidakHadir(e.target.value)}
                      placeholder="Otomatis terisi dari presensi harian…"
                      className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="jurnal-catatan"
                    className="block text-xs font-bold mb-1.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Catatan Kejadian / Kendala
                  </label>
                  <textarea
                    id="jurnal-catatan"
                    rows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Kondisi kelas, kendala teknis, tugas rumah, atau tindak lanjut siswa…"
                    className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={savingJurnal}
                    className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    {savingJurnal
                      ? 'Menyimpan…'
                      : existingJurnal
                        ? 'Perbarui Jurnal'
                        : 'Simpan Jurnal'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      )}

      {/* Riwayat & Filter Jurnal Mengajar */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold" style={{ color: 'var(--ink)' }}>
            Riwayat Jurnal Mengajar
          </h2>
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            {filteredHistory.length} entri
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-soft)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Cari materi, metode, mapel, guru…"
              aria-label="Cari riwayat jurnal"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input w-full pl-10 pr-4 py-2.5 rounded-full text-sm"
            />
          </div>
          <select
            aria-label="Filter kelas"
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="glass-input px-4 py-2.5 rounded-full text-sm font-medium"
          >
            <option value="">Semua Kelas</option>
            {data.kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Filter tanggal"
            value={filterTanggal}
            onChange={(e) => setFilterTanggal(e.target.value)}
            className="glass-input px-4 py-2.5 rounded-full text-sm tabular-nums"
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
          <table className="frosted-table w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <th className="py-3 px-4 font-bold">Tanggal &amp; Jam</th>
                <th className="py-3 px-4 font-bold">Kelas / Mapel</th>
                <th className="py-3 px-4 font-bold">Guru</th>
                <th className="py-3 px-4 font-bold">Materi &amp; Metode</th>
                <th className="py-3 px-4 font-bold">Status</th>
                {editable && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="text-sm">
              {filteredHistory.length > 0 ? (
                filteredHistory.map((jm) => {
                  const kelas = getKelasById(jm.kelas_id);
                  return (
                    <tr key={jm.id}>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                          {formatTanggalIndo(jm.tanggal)}
                        </div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {formatJamDisplay(jm.jam_ke)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold" style={{ color: 'var(--ink)' }}>
                          {jm.mapel}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          {kelas?.nama_kelas ?? '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                        {jm.guru_nama}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-bold max-w-xs" style={{ color: 'var(--ink)' }}>
                          {jm.materi}
                        </div>
                        {jm.metode && (
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--brand)' }}>
                            Metode: {jm.metode}
                          </div>
                        )}
                        {jm.siswa_tidak_hadir && (
                          <div className="text-[11px] text-[#E05A40] mt-0.5">
                            Absen: {jm.siswa_tidak_hadir}
                          </div>
                        )}
                        {jm.catatan && (
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {jm.catatan}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${statusBadge(
                            jm.status_guru
                          )}`}
                        >
                          {jm.status_guru}
                        </span>
                      </td>
                      {editable && (
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          {jm.jadwal_id && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedJadwalId(jm.jadwal_id);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="p-2 rounded-xl bg-[#E7F1FF] text-[#2563EB] hover:brightness-95 cursor-pointer"
                              aria-label="Edit jurnal di form utama"
                              title="Buka slot ini di form atas"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleting(jm)}
                            className="p-2 rounded-xl bg-[#FFEBE5] text-[#E05A40] hover:brightness-95 cursor-pointer"
                            aria-label="Hapus jurnal"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={editable ? 6 : 5}>
                    <EmptyState
                      title="Belum ada riwayat jurnal"
                      description="Pilih slot jadwal di atas untuk mulai mengisi presensi dan jurnal mengajar."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Jurnal Mengajar"
        message={`Yakin ingin menghapus jurnal "${deleting?.mapel ?? ''}" tanggal ${formatTanggalIndo(deleting?.tanggal)}?`}
        busy={busyDelete}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
