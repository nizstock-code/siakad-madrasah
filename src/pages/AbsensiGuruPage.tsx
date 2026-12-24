import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Save, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import type { StatusAbsensiGuru } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';

interface DraftGuruRow {
  jam_masuk: string;
  status: StatusAbsensiGuru;
  keterangan: string;
}

const STATUS_OPTIONS: StatusAbsensiGuru[] = ['Hadir', 'Sakit', 'Izin', 'Dinas Luar', 'Alpha'];

export function AbsensiGuruPage() {
  const { profile, canEdit, hasRole } = useAuth();
  const { data, todayISO, upsertAbsensiGuruBatch } = useData();
  const { showToast } = useToast();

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
      const st = draft[g.id]?.status ?? 'Hadir';
      counts[st]++;
    });
    return counts;
  }, [activeGurus, draft]);

  const recordedCount = useMemo(
    () =>
      data.absensi_guru.filter((a) => String(a.tanggal).slice(0, 10) === tanggal).length,
    [data.absensi_guru, tanggal]
  );

  const markAllPresent = () => {
    const nowTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
    const next: Record<number, DraftGuruRow> = {};
    activeGurus.forEach((g) => {
      const prev = draft[g.id];
      next[g.id] = {
        jam_masuk: prev?.jam_masuk || nowTime,
        status: 'Hadir',
        keterangan: prev?.keterangan || '',
      };
    });
    setDraft(next);
    showToast('Semua guru ditandai Hadir. Jangan lupa klik Simpan Kehadiran.');
  };

  const handleSave = async () => {
    if (activeGurus.length === 0) return;
    setSaving(true);
    try {
      const rowsToSave = canManageAll
        ? activeGurus
        : activeGurus.filter((g) => g.id === profile?.guru_id);
      if (rowsToSave.length === 0) {
        showToast('Akun Anda belum tertaut ke data guru. Hubungi Admin/TU.', 'error');
        return;
      }
      await upsertAbsensiGuruBatch(
        rowsToSave.map((g) => ({
          tanggal,
          guru_id: g.id,
          jam_masuk: (draft[g.id]?.jam_masuk ?? '').trim(),
          status: draft[g.id]?.status ?? 'Hadir',
          keterangan: (draft[g.id]?.keterangan ?? '').trim(),
        }))
      );
      showToast(`Presensi ${rowsToSave.length} guru berhasil disimpan!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan presensi guru.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const canEditRow = (guruId: number) =>
    canManageAll || (canEdit('absensi_guru') && profile?.guru_id === guruId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Absensi & Kehadiran Guru</h1>
          <p className="text-sm text-[#6E6D86]">
            {canManageAll
              ? 'Rekap presensi harian tenaga pendidik (upsert atomik per tanggal & guru).'
              : hasRole('kepsek')
                ? 'Monitoring kehadiran guru hari ini (Read-Only).'
                : 'Lakukan check-in kehadiran harian Anda.'}
          </p>
        </div>

        {(canManageAll || (canEdit('absensi_guru') && profile?.guru_id)) && (
          <div className="flex flex-wrap gap-2">
            {canManageAll && (
              <button
                type="button"
                onClick={markAllPresent}
                className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4 text-emerald-500" /> Hadir Semua
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Kehadiran'}
            </button>
          </div>
        )}
      </div>

      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="glass-input px-4 py-2.5 rounded-full text-sm tabular-nums"
            />
            <span className="glass-pill px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 tabular-nums">
              <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
              {recordedCount} / {activeGurus.length} Tersimpan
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
          <table className="frosted-table w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#6E6D86]">
                <th className="py-3 px-4 font-bold">Nama Guru</th>
                <th className="py-3 px-4 font-bold">Mapel / Jabatan</th>
                <th className="py-3 px-4 font-bold">Jam Masuk</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {activeGurus.length > 0 ? (
                activeGurus.map((g) => {
                  const row = draft[g.id] ?? { jam_masuk: '', status: 'Hadir', keterangan: '' };
                  const rowEditable = canEditRow(g.id);
                  return (
                    <tr key={g.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#23213D]">
                          {g.nama}{' '}
                          {profile?.guru_id === g.id && (
                            <span className="ml-1 text-[10px] font-extrabold text-[#6D58C8]">
                              (Anda)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#6E6D86] tabular-nums">
                          {g.nip || 'Non-PNS'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6E6D86]">
                        <div className="font-semibold text-[#23213D]">{g.mapel}</div>
                        <div>{g.jabatan}</div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="time"
                          disabled={!rowEditable}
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
                          disabled={!rowEditable}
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
                          disabled={!rowEditable}
                          value={row.keterangan}
                          placeholder="Catatan kehadiran..."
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
                  <td colSpan={5}>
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
