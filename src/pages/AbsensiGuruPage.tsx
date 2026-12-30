import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCheck, Lock, Save, ShieldAlert, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { formatTanggalIndo, getNowWibTimeString } from '../lib/format';
import type { StatusAbsensiGuru } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';

interface DraftGuruRow {
  jam_masuk: string;
  status: StatusAbsensiGuru;
  keterangan: string;
}

const STATUS_OPTIONS: StatusAbsensiGuru[] = ['Hadir', 'Sakit', 'Izin', 'Dinas Luar', 'Alpha'];

export function AbsensiGuruPage() {
  const { canEdit, hasRole } = useAuth();
  const { data, todayISO, upsertAbsensiGuruBatch } = useData();
  const { showToast } = useToast();

  // Hak akses ketat: HANYA 4 role pimpinan/TU
  const canViewRecap =
    hasRole('admin') ||
    hasRole('kepsek') ||
    hasRole('waka_kurikulum') ||
    hasRole('waka_kesiswaan');

  const canManageAll =
    canEdit('absensi_guru') &&
    (hasRole('admin') || hasRole('waka_kurikulum') || hasRole('waka_kesiswaan'));

  const [tanggal, setTanggal] = useState(todayISO);
  const [draft, setDraft] = useState<Record<number, DraftGuruRow>>({});
  const [saving, setSaving] = useState(false);

  const activeGurus = useMemo(
    () => data.guru.filter((g) => g.status === 'Aktif'),
    [data.guru]
  );

  // Hitung jumlah jurnal yang sudah disimpan guru pada tanggal terpilih
  const journalCountByGuru = useMemo(() => {
    const byId = new Map<number, number>();
    const byName = new Map<string, number>();
    data.jurnal_mengajar.forEach((jm) => {
      if (String(jm.tanggal).slice(0, 10) !== tanggal) return;
      if (jm.guru_id) {
        byId.set(jm.guru_id, (byId.get(jm.guru_id) ?? 0) + 1);
      }
      const key = (jm.guru_nama || '').toLowerCase().trim();
      if (key) {
        byName.set(key, (byName.get(key) ?? 0) + 1);
      }
    });
    return { byId, byName };
  }, [data.jurnal_mengajar, tanggal]);

  const getJournalCount = (guruId: number, guruNama: string): number => {
    return (
      journalCountByGuru.byId.get(guruId) ??
      journalCountByGuru.byName.get(guruNama.toLowerCase().trim()) ??
      0
    );
  };

  useEffect(() => {
    const next: Record<number, DraftGuruRow> = {};
    activeGurus.forEach((g) => {
      const rec = data.absensi_guru.find(
        (a) => a.guru_id === g.id && String(a.tanggal).slice(0, 10) === tanggal
      );
      next[g.id] = {
        jam_masuk: rec ? rec.jam_masuk || '' : '',
        status: rec ? rec.status : 'Hadir',
        keterangan: rec ? rec.keterangan || '' : '',
      };
    });
    setDraft(next);
  }, [activeGurus, data.absensi_guru, tanggal]);

  const summary = useMemo(() => {
    const counts = { Hadir: 0, Sakit: 0, Izin: 0, 'Dinas Luar': 0, Alpha: 0 };
    activeGurus.forEach((g) => {
      const rec = data.absensi_guru.find(
        (a) => a.guru_id === g.id && String(a.tanggal).slice(0, 10) === tanggal
      );
      const st = draft[g.id]?.status ?? rec?.status;
      if (st && st in counts) counts[st]++;
    });
    return counts;
  }, [activeGurus, data.absensi_guru, draft, tanggal]);

  const recordedCount = useMemo(
    () =>
      data.absensi_guru.filter((a) => String(a.tanggal).slice(0, 10) === tanggal).length,
    [data.absensi_guru, tanggal]
  );

  const autoRecordedCount = useMemo(
    () =>
      data.absensi_guru.filter(
        (a) =>
          String(a.tanggal).slice(0, 10) === tanggal &&
          (a.keterangan || '').toLowerCase().includes('otomatis dari jurnal')
      ).length,
    [data.absensi_guru, tanggal]
  );

  const markAllPresent = () => {
    const nowTime = getNowWibTimeString();
    const next: Record<number, DraftGuruRow> = {};
    activeGurus.forEach((g) => {
      const prev = draft[g.id];
      next[g.id] = {
        jam_masuk: prev?.jam_masuk || nowTime,
        status: 'Hadir',
        keterangan: prev?.keterangan || 'Dicatat oleh Admin/Waka',
      };
    });
    setDraft(next);
    showToast('Semua guru ditandai Hadir. Klik Simpan Rekap untuk memperbarui database.');
  };

  const handleSave = async () => {
    if (!canManageAll || activeGurus.length === 0) return;
    setSaving(true);
    try {
      await upsertAbsensiGuruBatch(
        activeGurus.map((g) => ({
          tanggal,
          guru_id: g.id,
          jam_masuk: (draft[g.id]?.jam_masuk ?? '').trim(),
          status: draft[g.id]?.status ?? 'Hadir',
          keterangan: (draft[g.id]?.keterangan ?? '').trim(),
        }))
      );
      showToast(`Rekap kehadiran ${activeGurus.length} guru berhasil disimpan.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan rekap kehadiran guru.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!canViewRecap) {
    return (
      <div className="glass-card p-8">
        <EmptyState
          icon={ShieldAlert}
          title="Akses Terbatas"
          description="Rekap Kehadiran Guru hanya tersedia untuk Admin/TU, Kepala Madrasah, Waka Kurikulum, dan Waka Kesiswaan. Kehadiran guru tercatat otomatis saat Anda menyimpan Jurnal Mengajar."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            Rekap Kehadiran Guru
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {canManageAll
              ? 'Kehadiran otomatis tercatat "Hadir" dari pengisian Jurnal Mengajar pertama setiap hari. Admin/Waka dapat menyesuaikan izin, sakit, atau dinas luar.'
              : 'Monitoring otomatis kehadiran guru berdasarkan Jurnal Mengajar (Read-Only Kepala Madrasah).'}
          </p>
        </div>

        {canManageAll ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={markAllPresent}
              className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 hover:brightness-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              <CheckCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" /> Hadir Semua
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Menyimpan…' : 'Simpan Rekap'}
            </button>
          </div>
        ) : (
          <span className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 self-start">
            <Lock className="w-3.5 h-3.5" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
            Read-Only • {formatTanggalIndo(tanggal)}
          </span>
        )}
      </div>

      <div className="glass-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="rekap-guru-tanggal" className="sr-only">
              Pilih tanggal rekap kehadiran guru
            </label>
            <input
              id="rekap-guru-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="glass-input px-4 py-2.5 rounded-full text-sm tabular-nums"
            />
            <span className="glass-pill px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 tabular-nums">
              <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
              {recordedCount} / {activeGurus.length} Tercatat
            </span>
            <span className="px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 tabular-nums bg-emerald-500/12 text-emerald-700 border border-emerald-500/25">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              {autoRecordedCount} Auto Jurnal
            </span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 tabular-nums">
              Hadir: {summary.Hadir}
            </span>
            <span className="px-3 py-1 rounded-full bg-sky-500/15 text-sky-600 tabular-nums">
              Dinas Luar: {summary['Dinas Luar']}
            </span>
            <span className="px-3 py-1 rounded-full bg-violet-500/15 text-violet-600 tabular-nums">
              Sakit: {summary.Sakit}
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 tabular-nums">
              Izin: {summary.Izin}
            </span>
            <span className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-600 tabular-nums">
              Alpha: {summary.Alpha}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
          <table className="frosted-table w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <th className="py-3 px-4 font-bold">Nama Guru</th>
                <th className="py-3 px-4 font-bold">Mapel</th>
                <th className="py-3 px-4 font-bold text-center">Jurnal Hari Ini</th>
                <th className="py-3 px-4 font-bold">Jam Masuk</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {activeGurus.length > 0 ? (
                activeGurus.map((g) => {
                  const row = draft[g.id] ?? { jam_masuk: '', status: 'Hadir', keterangan: '' };
                  const jurnalCount = getJournalCount(g.id, g.nama);
                  const isAutoJurnal = (row.keterangan || '')
                    .toLowerCase()
                    .includes('otomatis dari jurnal');
                  return (
                    <tr key={g.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold flex flex-wrap items-center gap-1.5" style={{ color: 'var(--ink)' }}>
                          <span>{g.nama}</span>
                          {isAutoJurnal && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 border border-emerald-500/25">
                              Auto Jurnal
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                          {g.nip || 'Non-PNS'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs" style={{ color: 'var(--ink-muted)' }}>
                        <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                          {g.mapel}
                        </div>
                        <div>{g.jabatan}</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${
                            jurnalCount > 0
                              ? 'bg-emerald-500/15 text-emerald-700'
                              : 'bg-slate-400/15'
                          }`}
                          style={jurnalCount > 0 ? undefined : { color: 'var(--ink-muted)' }}
                        >
                          {jurnalCount} Jurnal
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="time"
                          aria-label={`Jam masuk ${g.nama}`}
                          disabled={!canManageAll}
                          value={row.jam_masuk}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [g.id]: { ...row, jam_masuk: e.target.value },
                            }))
                          }
                          className="glass-input px-3 py-1.5 rounded-xl text-xs tabular-nums disabled:opacity-65"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status kehadiran ${g.nama}`}
                          disabled={!canManageAll}
                          value={row.status}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [g.id]: { ...row, status: e.target.value as StatusAbsensiGuru },
                            }))
                          }
                          className="glass-input px-3 py-1.5 rounded-full text-xs font-bold disabled:opacity-65"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          aria-label={`Keterangan kehadiran ${g.nama}`}
                          disabled={!canManageAll}
                          value={row.keterangan}
                          placeholder="Catatan kehadiran…"
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [g.id]: { ...row, keterangan: e.target.value },
                            }))
                          }
                          className="glass-input w-full px-3 py-1.5 rounded-xl text-xs disabled:opacity-65"
                        />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6}>
                    <EmptyState title="Belum ada data guru aktif" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
