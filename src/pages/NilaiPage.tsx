import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { MAPEL_LIST } from '../lib/constants';
import { calcNilaiAkhir, getPredikat, getPredikatBadgeClass } from '../lib/format';
import { nilaiSchema } from '../lib/validation';
import type { Nilai, Semester } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { RaporModal } from '../components/ui/RaporModal';

export function NilaiPage() {
  const { profile, canEdit } = useAuth();
  const { data, scopedSiswa, getSiswaById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('nilai');
  const [filterSemester, setFilterSemester] = useState<'' | Semester>('');
  const [filterMapel, setFilterMapel] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Nilai | null>(null);
  const [deleting, setDeleting] = useState<Nilai | null>(null);
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const mapelOptions =
    profile?.role === 'guru' && profile.mapel_ampu ? [profile.mapel_ampu] : [...MAPEL_LIST];

  const [form, setForm] = useState({
    siswa_id: '',
    mapel: mapelOptions[0] ?? MAPEL_LIST[0],
    semester: 'Ganjil' as Semester,
    tugas: 85,
    uts: 84,
    uas: 88,
    catatan_wali: '',
  });

  const filtered = useMemo(() => {
    const scopedIds = new Set(scopedSiswa.map((s) => s.id));
    return data.nilai.filter((n) => {
      if (
        profile?.role === 'guru' &&
        profile.mapel_ampu &&
        n.mapel.toLowerCase() !== profile.mapel_ampu.toLowerCase()
      ) {
        return false;
      }
      if (profile?.role === 'wali_kelas' && !scopedIds.has(n.siswa_id)) {
        return false;
      }
      if (filterSemester && n.semester !== filterSemester) return false;
      if (filterMapel && n.mapel !== filterMapel) return false;
      return true;
    });
  }, [data.nilai, profile, scopedSiswa, filterSemester, filterMapel]);

  const previewAkhir = calcNilaiAkhir(form.tugas, form.uts, form.uas);
  const showCatatanField = profile?.role === 'admin' || profile?.role === 'wali_kelas';

  const openCreate = () => {
    setEditing(null);
    setForm({
      siswa_id: scopedSiswa[0] ? String(scopedSiswa[0].id) : '',
      mapel: mapelOptions[0] ?? MAPEL_LIST[0],
      semester: data.pengaturan.semester_aktif,
      tugas: 85,
      uts: 84,
      uas: 88,
      catatan_wali: '',
    });
    setModalOpen(true);
  };

  const openEdit = (n: Nilai) => {
    setEditing(n);
    setForm({
      siswa_id: String(n.siswa_id),
      mapel: n.mapel,
      semester: n.semester,
      tugas: Number(n.tugas),
      uts: Number(n.uts),
      uas: Number(n.uas),
      catatan_wali: n.catatan_wali || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = nilaiSchema.safeParse({
      siswa_id: Number(form.siswa_id),
      mapel: form.mapel,
      semester: form.semester,
      tugas: Number(form.tugas),
      uts: Number(form.uts),
      uas: Number(form.uas),
      catatan_wali: form.catatan_wali,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali nilai.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateRow('nilai', editing.id, parsed.data);
        showToast('Nilai berhasil diperbarui.');
      } else {
        await insertRow('nilai', parsed.data);
        showToast('Nilai berhasil disimpan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan nilai.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('nilai', deleting.id);
      showToast('Data nilai berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus nilai.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Input Nilai & Rapor</h1>
          <p className="text-sm text-[#6E6D86]">
            Nilai Akhir dihitung otomatis di PostgreSQL: 30% Tugas + 30% UTS + 40% UAS.
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> Input Nilai
          </button>
        )}
      </div>

      <div className="soft-card p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          <select
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value as '' | Semester)}
            className="px-4 py-2 rounded-full bg-[#F3F4FA] text-xs font-bold text-[#6E6D86] outline-none"
          >
            <option value="">Semua Semester</option>
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
          <select
            value={filterMapel}
            onChange={(e) => setFilterMapel(e.target.value)}
            className="px-4 py-2 rounded-full bg-[#F3F4FA] text-xs font-bold text-[#6E6D86] outline-none"
          >
            <option value="">Semua Mata Pelajaran</option>
            {mapelOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="text-[11px] uppercase text-[#6E6D86] border-b border-[#F0F0F7]">
                <th className="py-3 px-4 font-bold">Siswa</th>
                <th className="py-3 px-4 font-bold">Mapel</th>
                <th className="py-3 px-4 font-bold text-center">Sem</th>
                <th className="py-3 px-4 font-bold text-center">Tugas</th>
                <th className="py-3 px-4 font-bold text-center">UTS</th>
                <th className="py-3 px-4 font-bold text-center">UAS</th>
                <th className="py-3 px-4 font-bold text-center">Akhir</th>
                <th className="py-3 px-4 font-bold text-center">Predikat</th>
                <th className="py-3 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4FA] text-sm">
              {filtered.length > 0 ? (
                filtered.map((n) => {
                  const siswa = getSiswaById(n.siswa_id);
                  const akhir = Number(n.nilai_akhir ?? calcNilaiAkhir(n.tugas, n.uts, n.uas));
                  const pred = getPredikat(akhir);
                  return (
                    <tr key={n.id} className="hover:bg-[#F9F9FE]">
                      <td className="py-3 px-4 font-bold text-[#23213D]">
                        {siswa ? siswa.nama : 'Siswa'}
                      </td>
                      <td className="py-3 px-4">{n.mapel}</td>
                      <td className="py-3 px-4 text-center text-xs text-[#6E6D86]">
                        {n.semester}
                      </td>
                      <td className="py-3 px-4 text-center tabular-nums">{n.tugas}</td>
                      <td className="py-3 px-4 text-center tabular-nums">{n.uts}</td>
                      <td className="py-3 px-4 text-center tabular-nums">{n.uas}</td>
                      <td className="py-3 px-4 text-center font-extrabold tabular-nums">{akhir}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${getPredikatBadgeClass(
                            pred
                          )}`}
                        >
                          {pred}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setRaporSiswaId(n.siswa_id)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#E6FAF2] text-[#059669] text-xs font-bold"
                        >
                          Rapor
                        </button>
                        {editable && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(n)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(n)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold"
                            >
                              Hapus
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9}>
                    <EmptyState title="Belum ada data nilai" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Nilai Siswa' : 'Input Nilai Siswa'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Siswa *</label>
            <select
              required
              disabled={editing !== null}
              value={form.siswa_id}
              onChange={(e) => setForm({ ...form, siswa_id: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
            >
              {scopedSiswa.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.nis})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Mata Pelajaran</label>
              <select
                disabled={editing !== null}
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
              >
                {mapelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Semester</label>
              <select
                disabled={editing !== null}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value as Semester })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Tugas (30%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={form.tugas}
                onChange={(e) => setForm({ ...form, tugas: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">UTS (30%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={form.uts}
                onChange={(e) => setForm({ ...form, uts: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">UAS (40%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={form.uas}
                onChange={(e) => setForm({ ...form, uas: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#EFEAFF]/70 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#6E6D86]">Perkiraan Nilai Akhir</span>
            <span className="font-extrabold text-[#6D58C8] tabular-nums">
              {previewAkhir} ({getPredikat(previewAkhir)})
            </span>
          </div>

          {showCatatanField && (
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Catatan Wali Kelas
              </label>
              <input
                value={form.catatan_wali}
                onChange={(e) => setForm({ ...form, catatan_wali: e.target.value })}
                placeholder="Catatan perkembangan siswa..."
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-5 py-2.5 rounded-full bg-[#F3F4FA] text-[#6E6D86] text-xs font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </Modal>

      <RaporModal siswaId={raporSiswaId} onClose={() => setRaporSiswaId(null)} />

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Nilai"
        message={`Yakin ingin menghapus nilai ${deleting?.mapel ?? ''} ini?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
