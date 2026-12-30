import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { MAPEL_LIST } from '../../lib/constants';
import {
  analyzeScheduleConflicts,
  formatJamDisplay,
  generateAutoSchedule,
  getMapelRumpun,
  matchJadwalToSlotIndex,
  RUMPUN_LIST,
  RUMPUN_META,
  type AutoScheduleResult,
  type ScheduleAllocation,
  type ScheduleDraftRow,
} from '../../lib/scheduleUtils';
import type { Hari } from '../../types/database';
import { Modal } from './Modal';

interface AutoSchedulerModalProps {
  open: boolean;
  onClose: () => void;
}

type PreviewTab = 'kelas' | 'guru' | 'beban';

function guessRoomForMapel(mapel: string, defaultRoomIndex: number): string {
  const m = mapel.toLowerCase();
  if (m.includes('fisika')) return 'Lab Fisika';
  if (m.includes('biologi')) return 'Lab Biologi';
  if (m.includes('kimia')) return 'Lab Kimia';
  if (m.includes('informatika') || m.includes('tik')) return 'Lab Komputer';
  return `R. ${101 + (defaultRoomIndex % 6)}`;
}

export function AutoSchedulerModal({ open, onClose }: AutoSchedulerModalProps) {
  const { data, replaceAllJadwal } = useData();
  const { showToast } = useToast();

  const activeKelas = useMemo(
    () => data.kelas.filter((k) => k.is_active !== false),
    [data.kelas]
  );
  const activeGuru = useMemo(
    () => data.guru.filter((g) => g.status === 'Aktif' && g.is_active !== false),
    [data.guru]
  );
  const kelasNameById = useMemo(() => {
    const map = new Map<number, string>();
    data.kelas.forEach((k) => map.set(k.id, k.nama_kelas));
    return map;
  }, [data.kelas]);

  const [daysCount, setDaysCount] = useState<5 | 6>(6);
  const [pattern, setPattern] = useState<'kembar_2jp' | 'satuan_1jp'>('kembar_2jp');
  const [avoidTeacherConflict, setAvoidTeacherConflict] = useState(true);
  const [avoidClassConflict, setAvoidClassConflict] = useState(true);
  const [allocations, setAllocations] = useState<ScheduleAllocation[]>([]);
  const [seedOffset, setSeedOffset] = useState(0);

  const [result, setResult] = useState<AutoScheduleResult | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('kelas');
  const [previewKelasId, setPreviewKelasId] = useState<string>('');
  const [previewGuru, setPreviewGuru] = useState<string>('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Inisialisasi daftar alokasi dari guru & kelas aktif saat modal dibuka
  useEffect(() => {
    if (!open) return;
    const kelasIds = activeKelas.map((k) => k.id);
    const defaultAllocations: ScheduleAllocation[] = activeGuru.map((g, idx) => ({
      id: `alloc-${g.id}`,
      guru_nama: g.nama,
      mapel: g.mapel || MAPEL_LIST[idx % MAPEL_LIST.length],
      jpPerMinggu: 2,
      ruang: guessRoomForMapel(g.mapel, idx),
      kelasIds: kelasIds.length > 0 ? [...kelasIds] : [],
    }));
    setAllocations(defaultAllocations);
    setResult(null);
    setSeedOffset(0);
    setEditingIdx(null);
    setPreviewTab('kelas');
    setPreviewKelasId(activeKelas[0] ? String(activeKelas[0].id) : '');
    setPreviewGuru(activeGuru[0]?.nama ?? '');
  }, [open, activeGuru, activeKelas]);

  const addAllocation = () => {
    const firstGuru = activeGuru[0];
    setAllocations((prev) => [
      ...prev,
      {
        id: `alloc-custom-${Date.now()}`,
        guru_nama: firstGuru?.nama ?? '',
        mapel: firstGuru?.mapel ?? MAPEL_LIST[0],
        jpPerMinggu: 2,
        ruang: guessRoomForMapel(firstGuru?.mapel ?? '', prev.length),
        kelasIds: activeKelas.map((k) => k.id),
      },
    ]);
  };

  const removeAllocation = (id: string) => {
    setAllocations((prev) => prev.filter((a) => a.id !== id));
  };

  const updateAllocation = (id: string, patch: Partial<ScheduleAllocation>) => {
    setAllocations((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const toggleClassInAllocation = (allocId: string, kelasId: number) => {
    setAllocations((prev) =>
      prev.map((a) => {
        if (a.id !== allocId) return a;
        const exists = a.kelasIds.includes(kelasId);
        return {
          ...a,
          kelasIds: exists ? a.kelasIds.filter((id) => id !== kelasId) : [...a.kelasIds, kelasId],
        };
      })
    );
  };

  const runGenerate = (nextOffset: number) => {
    if (activeKelas.length === 0) {
      showToast('Tambahkan data kelas terlebih dahulu sebelum menyusun jadwal.', 'error');
      return;
    }
    const validAllocs = allocations.filter(
      (a) => a.guru_nama.trim() && a.mapel.trim() && a.jpPerMinggu > 0 && a.kelasIds.length > 0
    );
    if (validAllocs.length === 0) {
      showToast('Isi minimal satu alokasi guru, mapel, JP, dan target kelas.', 'error');
      return;
    }

    const generated = generateAutoSchedule({
      daysCount,
      pattern,
      avoidTeacherConflict,
      avoidClassConflict,
      allocations: validAllocs,
      kelasNameById,
      seedOffset: nextOffset,
    });
    setResult(generated);
    setSeedOffset(nextOffset);
    setEditingIdx(null);

    if (!previewKelasId && activeKelas[0]) {
      setPreviewKelasId(String(activeKelas[0].id));
    }
    if (!previewGuru && generated.teacherSummary[0]) {
      setPreviewGuru(generated.teacherSummary[0].guru_nama);
    }

    if (generated.conflictCount === 0 && generated.unplacedCount === 0) {
      showToast(
        `Jadwal berhasil disusun: ${generated.schedule.length} sesi, 0 kres bentrok.`
      );
    } else if (generated.unplacedCount > 0) {
      showToast(
        `${generated.schedule.length} sesi tersusun, ${generated.unplacedCount} sesi belum muat. Tambah hari kerja atau kurangi JP.`,
        'info'
      );
    } else {
      showToast(`Terdapat ${generated.conflictCount} potensi kres pada hasil jadwal.`, 'error');
    }
  };

  // Menggeser hari / jam salah satu slot hasil generate secara manual sebelum terbit
  const updateGeneratedRow = (index: number, patch: Partial<ScheduleDraftRow>) => {
    if (!result) return;
    const nextSchedule = result.schedule.map((row, idx) =>
      idx === index ? { ...row, ...patch } : row
    );
    const { conflictCount, conflicts } = analyzeScheduleConflicts(nextSchedule, kelasNameById);
    // Rehitung ringkasan guru
    const teacherMap = new Map<
      string,
      { guru_nama: string; mapelSet: Set<string>; sessionCount: number; totalJp: number; days: Set<Hari> }
    >();
    const sessionJp = pattern === 'satuan_1jp' ? 1 : 2;
    nextSchedule.forEach((row) => {
      const key = row.guru_nama.toLowerCase();
      let rec = teacherMap.get(key);
      if (!rec) {
        rec = {
          guru_nama: row.guru_nama,
          mapelSet: new Set(),
          sessionCount: 0,
          totalJp: 0,
          days: new Set(),
        };
        teacherMap.set(key, rec);
      }
      rec.mapelSet.add(row.mapel);
      rec.sessionCount += 1;
      rec.totalJp += sessionJp;
      rec.days.add(row.hari);
    });

    setResult({
      ...result,
      schedule: nextSchedule,
      conflictCount,
      conflicts,
      teacherSummary: Array.from(teacherMap.values())
        .map((r) => ({
          guru_nama: r.guru_nama,
          mapelSet: Array.from(r.mapelSet),
          sessionCount: r.sessionCount,
          totalJp: r.totalJp,
          days: result.daysUsed.filter((h) => r.days.has(h)),
        }))
        .sort((a, b) => b.totalJp - a.totalJp || a.guru_nama.localeCompare(b.guru_nama)),
    });
  };

  const handlePublish = async () => {
    if (!result || result.schedule.length === 0) return;
    setPublishing(true);
    try {
      await replaceAllJadwal(result.schedule);
      showToast(
        `${result.schedule.length} slot jadwal berhasil diterbitkan ke semua guru.`
      );
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menerbitkan jadwal ke Supabase.',
        'error'
      );
    } finally {
      setPublishing(false);
    }
  };

  const totalRequestedJp = useMemo(
    () =>
      allocations.reduce(
        (acc, a) => acc + Math.max(0, a.jpPerMinggu) * a.kelasIds.length,
        0
      ),
    [allocations]
  );

  const slotMode: '2jp' | '1jp' = pattern === 'satuan_1jp' ? '1jp' : '2jp';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pembuat Jadwal Otomatis (Auto-Scheduler)"
      subtitle="Algoritma anti-bentrok lokal untuk menyusun jadwal seluruh kelas tanpa API eksternal."
      maxWidthClass="max-w-5xl"
    >
      <div className="max-h-[84vh] overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5">
        {/* Pengaturan Generator */}
        <div
          className="p-4 rounded-2xl border grid grid-cols-1 lg:grid-cols-12 gap-4"
          style={{
            background: 'var(--surface-subtle)',
            borderColor: 'var(--row-divider)',
          }}
        >
          <div className="lg:col-span-4 space-y-1.5">
            <span className="block text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
              Hari Kerja Efektif
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {([5, 6] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setDaysCount(cnt)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                    daysCount === cnt ? 'btn-brand' : 'glass-pill hover:brightness-95'
                  }`}
                >
                  {cnt} Hari {cnt === 5 ? '(Sen–Jum)' : '(Sen–Sab)'}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-1.5">
            <span className="block text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
              Pola Penempatan Jam
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setPattern('kembar_2jp')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                  pattern === 'kembar_2jp' ? 'btn-brand' : 'glass-pill hover:brightness-95'
                }`}
              >
                Paket 2 Jam Kembar
              </button>
              <button
                type="button"
                onClick={() => setPattern('satuan_1jp')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                  pattern === 'satuan_1jp' ? 'btn-brand' : 'glass-pill hover:brightness-95'
                }`}
              >
                Satuan 1 Jam
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-1.5">
            <span className="block text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
              Aturan Anti-Bentrok
            </span>
            <div className="flex flex-col gap-1.5 pt-0.5">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer" style={{ color: 'var(--ink)' }}>
                <input
                  type="checkbox"
                  checked={avoidTeacherConflict}
                  onChange={(e) => setAvoidTeacherConflict(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--brand)]"
                />
                Hindari bentrok guru di jam sama
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer" style={{ color: 'var(--ink)' }}>
                <input
                  type="checkbox"
                  checked={avoidClassConflict}
                  onChange={(e) => setAvoidClassConflict(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--brand)]"
                />
                Hindari bentrok kelas di jam sama
              </label>
            </div>
          </div>
        </div>

        {/* Alokasi Guru, Mapel, JP per Minggu & Target Kelas */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                Alokasi Beban Mengajar ({allocations.length} Baris • Total {totalRequestedJp} JP/pekan)
              </h3>
              <p className="text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
                Sesuaikan JP per pekan untuk tiap kelas atau pilih kelas target sebelum generate.
              </p>
            </div>
            <button
              type="button"
              onClick={addAllocation}
              className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Tambah Baris
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
            <table className="frosted-table w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  <th className="py-2.5 px-3 font-bold">Guru</th>
                  <th className="py-2.5 px-3 font-bold">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-bold w-24">JP/Kls</th>
                  <th className="py-2.5 px-3 font-bold w-28">Ruang</th>
                  <th className="py-2.5 px-3 font-bold">Target Kelas</th>
                  <th className="py-2.5 px-3 font-bold text-right w-12">Hapus</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {allocations.map((alloc) => (
                  <tr key={alloc.id}>
                    <td className="py-2 px-3">
                      <select
                        value={alloc.guru_nama}
                        onChange={(e) => {
                          const gName = e.target.value;
                          const matched = activeGuru.find((g) => g.nama === gName);
                          updateAllocation(alloc.id, {
                            guru_nama: gName,
                            mapel: matched?.mapel || alloc.mapel,
                          });
                        }}
                        aria-label="Pilih guru"
                        className="glass-input w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold"
                      >
                        {activeGuru.map((g) => (
                          <option key={g.id} value={g.nama}>
                            {g.nama}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        list="auto-sched-mapel"
                        value={alloc.mapel}
                        onChange={(e) => updateAllocation(alloc.id, { mapel: e.target.value })}
                        aria-label="Mata pelajaran"
                        className="glass-input w-full px-2.5 py-1.5 rounded-xl text-xs"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={1}
                        max={12}
                        step={pattern === 'kembar_2jp' ? 2 : 1}
                        value={alloc.jpPerMinggu}
                        onChange={(e) =>
                          updateAllocation(alloc.id, {
                            jpPerMinggu: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label="JP per minggu per kelas"
                        className="glass-input w-full px-2.5 py-1.5 rounded-xl text-xs font-bold tabular-nums text-center"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={alloc.ruang}
                        onChange={(e) => updateAllocation(alloc.id, { ruang: e.target.value })}
                        aria-label="Ruang kelas"
                        placeholder="R. 101…"
                        className="glass-input w-full px-2.5 py-1.5 rounded-xl text-xs"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex flex-wrap gap-1">
                        {activeKelas.map((k) => {
                          const checked = alloc.kelasIds.includes(k.id);
                          return (
                            <button
                              key={k.id}
                              type="button"
                              aria-pressed={checked}
                              onClick={() => toggleClassInAllocation(alloc.id, k.id)}
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-[#7C5CF0] text-white border-[#7C5CF0]'
                                  : 'bg-transparent border-[var(--row-divider)] hover:bg-[var(--surface-hover)]'
                              }`}
                              style={checked ? undefined : { color: 'var(--ink-muted)' }}
                            >
                              {k.nama_kelas}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeAllocation(alloc.id)}
                        aria-label="Hapus alokasi"
                        className="p-1.5 rounded-lg bg-rose-500/12 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <datalist id="auto-sched-mapel">
              {MAPEL_LIST.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Tombol Utama Generate */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            Klik <strong>Generate Jadwal Otomatis</strong> untuk menyusun variasi baru tanpa bentrok.
          </div>
          <div className="flex flex-wrap gap-2">
            {result && (
              <button
                type="button"
                onClick={() => runGenerate(seedOffset + 1)}
                className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Acak Ulang
              </button>
            )}
            <button
              type="button"
              onClick={() => runGenerate(result ? seedOffset + 1 : 0)}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Generate Jadwal Otomatis
            </button>
          </div>
        </div>

        {/* Hasil Pratinjau & Analisis Bentrok */}
        {result && (
          <div
            className="p-4 sm:p-5 rounded-3xl border space-y-4 fade-in"
            style={{
              background: 'var(--surface-subtle)',
              borderColor: 'var(--row-divider)',
            }}
          >
            {/* Banner Analisis Bentrok */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold tabular-nums border ${
                    result.conflictCount === 0
                      ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35'
                      : 'bg-rose-500/15 text-rose-600 border-rose-500/35'
                  }`}
                >
                  {result.conflictCount === 0 ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  )}
                  Analisis Bentrok: {result.conflictCount} Kres
                </span>
                <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
                  {result.schedule.length} Sesi Terjadwal
                </span>
                {result.unplacedCount > 0 && (
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 border border-amber-500/30 tabular-nums">
                    {result.unplacedCount} Sesi Belum Muat
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'kelas', label: 'Pratinjau per Kelas', icon: CalendarRange },
                    { id: 'guru', label: 'Pratinjau per Guru', icon: Users },
                    { id: 'beban', label: 'Rekap Beban Guru', icon: Sparkles },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPreviewTab(t.id)}
                      className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        previewTab === t.id ? 'btn-brand' : 'glass-pill hover:brightness-95'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {result.conflicts.length > 0 && (
              <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-600 space-y-1">
                {result.conflicts.slice(0, 5).map((c, i) => (
                  <div key={i}>• {c}</div>
                ))}
              </div>
            )}

            {/* Pratinjau per Kelas */}
            {previewTab === 'kelas' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="preview-kelas-select"
                      className="text-xs font-bold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Kelas:
                    </label>
                    <select
                      id="preview-kelas-select"
                      value={previewKelasId}
                      onChange={(e) => {
                        setPreviewKelasId(e.target.value);
                        setEditingIdx(null);
                      }}
                      className="glass-input px-3.5 py-1.5 rounded-full text-xs font-bold"
                    >
                      {activeKelas.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nama_kelas}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Klik kartu slot untuk menggeser hari/jam sebelum diterbitkan.
                  </span>
                </div>

                <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                  <table className="w-full border-collapse min-w-[760px]">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider" style={{ background: 'var(--table-head-bg)', color: 'var(--ink-muted)' }}>
                        <th className="py-2.5 px-3 text-left font-bold sticky left-0 z-10 w-[130px]" style={{ background: 'var(--table-head-bg)' }}>
                          Jam
                        </th>
                        {result.daysUsed.map((hari) => (
                          <th key={hari} className="py-2.5 px-2.5 text-center font-bold">
                            {hari}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.slotsUsed.map((slot, slotIdx) => (
                        <tr key={slot.key} className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                          <td className="py-2.5 px-3 sticky left-0 z-10 align-middle" style={{ background: 'var(--surface-strong)' }}>
                            <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                              {slot.label}
                            </div>
                            <div className="text-[10.5px] font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                              {slot.jam}
                            </div>
                          </td>
                          {result.daysUsed.map((hari) => {
                            const matchIdx = result.schedule.findIndex(
                              (row) =>
                                String(row.kelas_id) === previewKelasId &&
                                row.hari === hari &&
                                matchJadwalToSlotIndex(row.jam, slotMode) === slotIdx
                            );
                            const row = matchIdx >= 0 ? result.schedule[matchIdx] : null;
                            if (!row) {
                              return (
                                <td key={hari} className="p-2 align-top">
                                  <div className="schedule-empty-cell h-[64px] rounded-xl flex items-center justify-center text-[11px] font-semibold">
                                    Kosong
                                  </div>
                                </td>
                              );
                            }
                            const rumpun = RUMPUN_META[getMapelRumpun(row.mapel)];
                            return (
                              <td key={hari} className="p-2 align-top">
                                <button
                                  type="button"
                                  onClick={() => setEditingIdx(matchIdx === editingIdx ? null : matchIdx)}
                                  className={`${rumpun.cardClass} w-full min-h-[64px] p-2.5 rounded-xl text-left flex flex-col justify-between gap-1 hover:brightness-95 transition cursor-pointer ${
                                    editingIdx === matchIdx ? 'ring-2 ring-[var(--brand)]' : ''
                                  }`}
                                >
                                  <div className="text-xs font-extrabold leading-tight truncate">
                                    {row.mapel}
                                  </div>
                                  <div className="schedule-card-sub text-[10.5px] font-semibold truncate">
                                    {row.guru_nama}
                                  </div>
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Panel Geser Slot Manual */}
                {editingIdx !== null && result.schedule[editingIdx] && (
                  <div
                    className="p-3.5 rounded-2xl border flex flex-wrap items-center gap-3"
                    style={{ background: 'var(--surface-strong)', borderColor: 'var(--brand)' }}
                  >
                    <div className="text-xs font-extrabold mr-auto" style={{ color: 'var(--ink)' }}>
                      Geser Slot: {result.schedule[editingIdx].mapel} ({kelasNameById.get(result.schedule[editingIdx].kelas_id)})
                    </div>
                    <select
                      value={result.schedule[editingIdx].hari}
                      onChange={(e) =>
                        updateGeneratedRow(editingIdx, { hari: e.target.value as Hari })
                      }
                      aria-label="Geser hari"
                      className="glass-input px-3 py-1.5 rounded-xl text-xs font-bold"
                    >
                      {result.daysUsed.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    <select
                      value={formatJamDisplay(result.schedule[editingIdx].jam)}
                      onChange={(e) => updateGeneratedRow(editingIdx, { jam: e.target.value })}
                      aria-label="Geser jam"
                      className="glass-input px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums"
                    >
                      {result.slotsUsed.map((s) => (
                        <option key={s.key} value={s.jam}>
                          {s.label} ({s.jam})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setEditingIdx(null)}
                      className="glass-pill px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Selesai
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Pratinjau per Guru */}
            {previewTab === 'guru' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="preview-guru-select"
                    className="text-xs font-bold"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Guru:
                  </label>
                  <select
                    id="preview-guru-select"
                    value={previewGuru}
                    onChange={(e) => setPreviewGuru(e.target.value)}
                    className="glass-input px-3.5 py-1.5 rounded-full text-xs font-bold"
                  >
                    {result.teacherSummary.map((t) => (
                      <option key={t.guru_nama} value={t.guru_nama}>
                        {t.guru_nama} ({t.totalJp} JP)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                  <table className="w-full border-collapse min-w-[760px]">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider" style={{ background: 'var(--table-head-bg)', color: 'var(--ink-muted)' }}>
                        <th className="py-2.5 px-3 text-left font-bold sticky left-0 z-10 w-[130px]" style={{ background: 'var(--table-head-bg)' }}>
                          Jam
                        </th>
                        {result.daysUsed.map((hari) => (
                          <th key={hari} className="py-2.5 px-2.5 text-center font-bold">
                            {hari}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.slotsUsed.map((slot, slotIdx) => (
                        <tr key={slot.key} className="border-t" style={{ borderColor: 'var(--row-divider)' }}>
                          <td className="py-2.5 px-3 sticky left-0 z-10 align-middle" style={{ background: 'var(--surface-strong)' }}>
                            <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                              {slot.label}
                            </div>
                            <div className="text-[10.5px] font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                              {slot.jam}
                            </div>
                          </td>
                          {result.daysUsed.map((hari) => {
                            const row = result.schedule.find(
                              (r) =>
                                r.guru_nama === previewGuru &&
                                r.hari === hari &&
                                matchJadwalToSlotIndex(r.jam, slotMode) === slotIdx
                            );
                            if (!row) {
                              return (
                                <td key={hari} className="p-2 align-top">
                                  <div className="schedule-empty-cell h-[60px] rounded-xl flex items-center justify-center text-[11px] font-semibold">
                                    Kosong
                                  </div>
                                </td>
                              );
                            }
                            const rumpun = RUMPUN_META[getMapelRumpun(row.mapel)];
                            return (
                              <td key={hari} className="p-2 align-top">
                                <div className={`${rumpun.cardClass} min-h-[60px] p-2.5 rounded-xl flex flex-col justify-between gap-1`}>
                                  <div className="text-xs font-extrabold truncate">{row.mapel}</div>
                                  <div className="schedule-card-sub text-[10.5px] font-semibold truncate">
                                    {kelasNameById.get(row.kelas_id) ?? '-'} • {row.ruang}
                                  </div>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Rekap Beban Guru */}
            {previewTab === 'beban' && (
              <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                <table className="frosted-table w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                      <th className="py-2.5 px-4 font-bold">Nama Guru</th>
                      <th className="py-2.5 px-4 font-bold">Mata Pelajaran</th>
                      <th className="py-2.5 px-4 font-bold text-center">Sesi</th>
                      <th className="py-2.5 px-4 font-bold text-center">Total JP/Pekan</th>
                      <th className="py-2.5 px-4 font-bold">Hari Mengajar</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs">
                    {result.teacherSummary.map((t) => (
                      <tr key={t.guru_nama}>
                        <td className="py-2.5 px-4 font-bold" style={{ color: 'var(--ink)' }}>
                          {t.guru_nama}
                        </td>
                        <td className="py-2.5 px-4" style={{ color: 'var(--ink-muted)' }}>
                          {t.mapelSet.join(', ')}
                        </td>
                        <td className="py-2.5 px-4 text-center font-bold tabular-nums">
                          {t.sessionCount}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className="px-2.5 py-0.5 rounded-full font-extrabold bg-[#EFEAFF] text-[#6D58C8] tabular-nums">
                            {t.totalJp} JP
                          </span>
                        </td>
                        <td className="py-2.5 px-4" style={{ color: 'var(--ink-muted)' }}>
                          {t.days.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Legenda Warna */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {RUMPUN_LIST.map((key) => {
                const meta = RUMPUN_META[key];
                return (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/10"
                      style={{ backgroundColor: meta.swatchBg, boxShadow: `inset 0 0 0 1px ${meta.dotColor}55` }}
                    />
                    {meta.label}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Tombol Simpan & Terbitkan */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-end gap-2.5"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold hover:brightness-95 cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={!result || result.schedule.length === 0 || publishing}
            onClick={() => void handlePublish()}
            className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {publishing ? 'Menerbitkan…' : 'Simpan & Terbitkan ke Semua Guru'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
