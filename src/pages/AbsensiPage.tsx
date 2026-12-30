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

export function AbsensiPage() {
  const { canEdit } = useAuth();
  const { data, waliKelasId, todayISO, upsertAbsensiBatch } = useData();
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

  const siswaKelas = useMemo(() => {
    if (activeKelasId === null) return [];
    return data.siswa.filter((s) => s.kelas_id === activeKelasId && s.status === 'Aktif');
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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#23213D]">Absensi Siswa</h1>
        <p className="text-sm text-[#6E6D86]">
          {editable
            ? 'Tandai kehadiran harian lalu simpan sekaligus (upsert atomik).'
            : 'Monitoring kehadiran siswa (Read-Only).'}
        </p>
      </div>

      <div className="soft-card p-5 space-y-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-3">
            <select
              disabled={waliKelasId !== null}
              value={activeKelasId ?? ''}
              onChange={(e) => setSelectedKelas(e.target.value)}
              className="px-4 py-2.5 rounded-full bg-[#F3F4FA] text-sm font-bold text-[#6D58C8] outline-none disabled:opacity-75"
            >
              {data.kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="px-4 py-2.5 rounded-full bg-[#F3F4FA] text-sm outline-none tabular-nums"
            />
          </div>

          {editable && siswaKelas.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan…' : 'Simpan Absensi'}
            </button>
          )}
        </div>

        {/* Ringkasan Cepat */}
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="px-3 py-1 rounded-full bg-[#E6FAF2] text-[#059669] tabular-nums">
            Hadir: {summary.Hadir}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#EFEAFF] text-[#6D58C8] tabular-nums">
            Sakit: {summary.Sakit}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#E7F1FF] text-[#2563EB] tabular-nums">
            Izin: {summary.Izin}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#FFEBE5] text-[#E05A40] tabular-nums">
            Alpa: {summary.Alpha}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#FFF5D9] text-[#B45309] tabular-nums">
            Terlambat: {summary.Terlambat}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="text-[11px] uppercase text-[#6E6D86] border-b border-[#F0F0F7]">
                <th className="py-3 px-4 font-bold">Nama Siswa</th>
                <th className="py-3 px-4 font-bold">NIS</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4FA] text-sm">
              {siswaKelas.length > 0 ? (
                siswaKelas.map((s) => {
                  const row = draft[s.id] ?? { status: 'Hadir', keterangan: '' };
                  return (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-bold text-[#23213D]">{s.nama}</td>
                      <td className="py-3 px-4 text-xs font-mono text-[#6E6D86] tabular-nums">
                        {s.nis}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={!editable}
                          value={row.status}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [s.id]: { ...row, status: e.target.value as StatusAbsensi },
                            }))
                          }
                          className="px-3.5 py-1.5 rounded-full bg-[#F3F4FA] text-xs font-bold outline-none disabled:opacity-75"
                        >
                          {(['Hadir', 'Sakit', 'Izin', 'Alpha', 'Terlambat'] as const).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt === 'Alpha' ? 'Alpa' : opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={!editable}
                          value={row.keterangan}
                          placeholder="Catatan kehadiran..."
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [s.id]: { ...row, keterangan: e.target.value },
                            }))
                          }
                          className="w-full px-3.5 py-1.5 rounded-xl bg-[#F3F4FA] text-xs outline-none disabled:opacity-75"
                        />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4}>
                    <EmptyState
                      title="Belum ada siswa aktif di kelas ini"
                      description="Pilih kelas lain atau tambahkan data siswa."
                    />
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
