import { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import type { StatusAbsensi } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';

interface DraftRow {
  status: StatusAbsensi;
  keterangan: string;
}

const MOBILE_STATUS_PILLS: Array<{
  key: StatusAbsensi;
  code: string;
  label: string;
  activeClass: string;
}> = [
  {
    key: 'Hadir',
    code: 'H',
    label: 'Hadir',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    key: 'Sakit',
    code: 'S',
    label: 'Sakit',
    activeClass: 'bg-violet-600 text-white border-violet-600',
  },
  {
    key: 'Izin',
    code: 'I',
    label: 'Izin',
    activeClass: 'bg-sky-600 text-white border-sky-600',
  },
  {
    key: 'Alpha',
    code: 'A',
    label: 'Alpa',
    activeClass: 'bg-rose-600 text-white border-rose-600',
  },
  {
    key: 'Terlambat',
    code: 'T',
    label: 'Terlambat',
    activeClass: 'bg-amber-500 text-white border-amber-500',
  },
];

export function AbsensiPage() {
  const { canEdit } = useAuth();
  const { data, waliKelasId, todayISO, getKelasById, upsertAbsensiBatch } = useData();
  const { showToast } = useToast();

  const editable = canEdit('absensi');
  const [selectedKelas, setSelectedKelas] = useState<string>('');
  const [tanggal, setTanggal] = useState<string>(todayISO);
  const [draft, setDraft] = useState<Record<number, DraftRow>>({});
  const [saving, setSaving] = useState(false);

  const activeKelasId = useMemo(() => {
    if (waliKelasId !== null) return waliKelasId;
    if (selectedKelas) return Number(selectedKelas);
    return data.kelas[0]?.id ?? null;
  }, [waliKelasId, selectedKelas, data.kelas]);

  const activeKelas = getKelasById(activeKelasId);

  const siswaKelas = useMemo(() => {
    if (activeKelasId === null) return [];
    return data.siswa
      .filter((s) => s.kelas_id === activeKelasId && s.status === 'Aktif')
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data.siswa, activeKelasId]);

  useEffect(() => {
    const next: Record<number, DraftRow> = {};
    siswaKelas.forEach((s) => {
      const rec = data.absensi.find(
        (a) => a.siswa_id === s.id && String(a.tanggal).slice(0, 10) === tanggal
      );
      next[s.id] = {
        status: rec ? rec.status : 'Hadir',
        keterangan: rec ? rec.keterangan || '' : '',
      };
    });
    setDraft(next);
  }, [siswaKelas, data.absensi, tanggal]);

  const summary = useMemo(() => {
    const counts: Record<StatusAbsensi, number> = {
      Hadir: 0,
      Sakit: 0,
      Izin: 0,
      Alpha: 0,
      Terlambat: 0,
    };
    siswaKelas.forEach((s) => {
      const st = draft[s.id]?.status ?? 'Hadir';
      counts[st] = (counts[st] ?? 0) + 1;
    });
    return counts;
  }, [siswaKelas, draft]);

  const handleSave = async () => {
    if (activeKelasId === null || siswaKelas.length === 0) return;
    setSaving(true);
    try {
      const rows = siswaKelas.map((s) => ({
        tanggal,
        siswa_id: s.id,
        kelas_id: activeKelasId,
        status: draft[s.id]?.status ?? 'Hadir',
        keterangan: (draft[s.id]?.keterangan ?? '').trim(),
      }));
      await upsertAbsensiBatch(rows);
      showToast(`Absensi ${rows.length} siswa berhasil disimpan!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan absensi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
          {waliKelasId !== null
            ? `Absensi Kelas Binaan (${activeKelas?.nama_kelas ?? '-'})`
            : 'Absensi Siswa'}
        </h1>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
          {editable
            ? 'Tandai kehadiran harian lalu simpan sekaligus (upsert atomik).'
            : 'Monitoring kehadiran siswa (Read-Only).'}
        </p>
      </div>

      <div className="glass-card p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="flex flex-wrap gap-2.5 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Pilih kelas absensi"
              disabled={waliKelasId !== null}
              value={activeKelasId ?? ''}
              onChange={(e) => setSelectedKelas(e.target.value)}
              className="glass-input px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold disabled:opacity-75"
            >
              {data.kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  Kelas {k.nama_kelas}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Pilih tanggal absensi"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="glass-input px-3.5 py-2 rounded-full text-xs sm:text-sm tabular-nums"
            />
          </div>

          {editable && siswaKelas.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="btn-brand px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-bold shadow-sm inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {saving ? 'Menyimpan…' : 'Simpan Absensi'}
            </button>
          )}
        </div>

        {/* Ringkasan Cepat */}
        <div className="flex flex-wrap gap-1.5 text-[11px] sm:text-xs font-bold">
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 tabular-nums">
            Hadir: {summary.Hadir}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-700 tabular-nums">
            Sakit: {summary.Sakit}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-700 tabular-nums">
            Izin: {summary.Izin}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-600 tabular-nums">
            Alpa: {summary.Alpha}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 tabular-nums">
            Terlambat: {summary.Terlambat}
          </span>
        </div>

        {siswaKelas.length === 0 ? (
          <EmptyState
            title="Belum ada siswa aktif di kelas ini"
            description="Pilih kelas lain atau tambahkan data siswa."
          />
        ) : (
          <>
            {/* Tampilan Mobile Kompak (< 768px) — Tanpa Scroll Kanan */}
            <div
              className="md:hidden divide-y rounded-2xl border overflow-hidden"
              style={{ borderColor: 'var(--row-divider)', background: 'var(--surface-subtle)' }}
            >
              {siswaKelas.map((s, idx) => {
                const row = draft[s.id] ?? { status: 'Hadir', keterangan: '' };
                return (
                  <div key={s.id} className="px-3 py-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                          {idx + 1}. {s.nama}
                        </div>
                        <div className="text-[10.5px] font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          NIS {s.nis}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {MOBILE_STATUS_PILLS.map((pill) => {
                          const active = row.status === pill.key;
                          return (
                            <button
                              key={pill.key}
                              type="button"
                              disabled={!editable}
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [s.id]: { ...row, status: pill.key },
                                }))
                              }
                              aria-label={`${s.nama}: ${pill.label}`}
                              title={pill.label}
                              className={`w-7 h-7 rounded-lg text-[11px] font-extrabold border transition-colors ${
                                active ? pill.activeClass : 'glass-pill'
                              } ${editable ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'}`}
                            >
                              {pill.code}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {(editable || row.keterangan) && (
                      <input
                        type="text"
                        aria-label={`Catatan kehadiran ${s.nama}`}
                        disabled={!editable}
                        value={row.keterangan}
                        placeholder="Catatan singkat (opsional)…"
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [s.id]: { ...row, keterangan: e.target.value },
                          }))
                        }
                        className="glass-input w-full px-2.5 py-1.5 rounded-lg text-[11px] disabled:opacity-70"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Tampilan Tabel Desktop (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className="text-[11px] uppercase border-b"
                    style={{ color: 'var(--ink-muted)', borderColor: 'var(--row-divider)' }}
                  >
                    <th className="py-3 px-4 font-bold">Nama Siswa</th>
                    <th className="py-3 px-3 font-bold">NIS</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm" style={{ borderColor: 'var(--row-divider)' }}>
                  {siswaKelas.map((s) => {
                    const row = draft[s.id] ?? { status: 'Hadir', keterangan: '' };
                    return (
                      <tr key={s.id} className="hover:bg-black/[0.02] transition-colors">
                        <td className="py-2.5 px-4 font-bold" style={{ color: 'var(--ink)' }}>
                          {s.nama}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {s.nis}
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            aria-label={`Status kehadiran ${s.nama}`}
                            disabled={!editable}
                            value={row.status}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [s.id]: { ...row, status: e.target.value as StatusAbsensi },
                              }))
                            }
                            className="glass-input px-3 py-1.5 rounded-full text-xs font-bold disabled:opacity-75"
                          >
                            {(['Hadir', 'Sakit', 'Izin', 'Alpha', 'Terlambat'] as const).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt === 'Alpha' ? 'Alpa' : opt}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="text"
                            aria-label={`Keterangan kehadiran ${s.nama}`}
                            disabled={!editable}
                            value={row.keterangan}
                            placeholder="Catatan kehadiran…"
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [s.id]: { ...row, keterangan: e.target.value },
                              }))
                            }
                            className="glass-input w-full px-3 py-1.5 rounded-xl text-xs disabled:opacity-75"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
