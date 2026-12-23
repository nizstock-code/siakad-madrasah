import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { KATEGORI_KESISWAAN } from '../lib/constants';
import { formatTanggalIndo } from '../lib/format';
import { kesiswaanSchema } from '../lib/validation';
import type { JenisKesiswaan, Kesiswaan } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function KesiswaanPage() {
  const { profile, canEdit } = useAuth();
  const { data, scopedSiswa, todayISO, getSiswaById, insertRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('kesiswaan');
  const [filterJenis, setFilterJenis] = useState<'' | JenisKesiswaan>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<Kesiswaan | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    siswa_id: '',
    jenis: 'Prestasi' as JenisKesiswaan,
    kategori: KATEGORI_KESISWAAN[0] as string,
    poin: 10,
    tanggal: todayISO,
    keterangan: '',
  });

  const filtered = useMemo(() => {
    const scopedIds = new Set(scopedSiswa.map((s) => s.id));
    return data.kesiswaan.filter((k) => {
      if (profile?.role === 'wali_kelas' && !scopedIds.has(k.siswa_id)) return false;
      if (filterJenis && k.jenis !== filterJenis) return false;
      return true;
    });
  }, [data.kesiswaan, profile, scopedSiswa, filterJenis]);

  const openCreate = () => {
    setForm({
      siswa_id: scopedSiswa[0] ? String(scopedSiswa[0].id) : '',
      jenis: 'Prestasi',
      kategori: KATEGORI_KESISWAAN[0],
      poin: 10,
      tanggal: todayISO,
      keterangan: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = kesiswaanSchema.safeParse({
      ...form,
      siswa_id: Number(form.siswa_id),
      poin: Math.abs(Number(form.poin)),
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali catatan poin.', 'error');
      return;
    }

    setSaving(true);
    try {
      await insertRow('kesiswaan', {
        ...parsed.data,
        poin: parsed.data.jenis === 'Prestasi' ? parsed.data.poin : -parsed.data.poin,
      });
      showToast('Catatan kesiswaan berhasil disimpan.');
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan catatan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('kesiswaan', deleting.id);
      showToast('Catatan kesiswaan berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus catatan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">
            Kesiswaan (Prestasi & Pelanggaran)
          </h1>
          <p className="text-sm text-[#6E6D86]">
            Catatan poin prestasi (+poin) dan pelanggaran kedisiplinan (-poin) siswa.
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> Catat Poin
          </button>
        )}
      </div>

      <div className="soft-card p-5 space-y-4">
        <div className="flex gap-2">
          {(['', 'Prestasi', 'Pelanggaran'] as const).map((j) => (
            <button
              key={j || 'all'}
              type="button"
              onClick={() => setFilterJenis(j)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                filterJenis === j
                  ? 'bg-[#846EDE] text-white shadow-sm'
                  : 'bg-[#F3F4FA] text-[#6E6D86] hover:bg-[#E7E9F5]'
              }`}
            >
              {j || 'Semua'}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="text-[11px] uppercase text-[#6E6D86] border-b border-[#F0F0F7]">
                <th className="py-3 px-4 font-bold">Tanggal</th>
                <th className="py-3 px-4 font-bold">Siswa</th>
                <th className="py-3 px-4 font-bold">Jenis & Kategori</th>
                <th className="py-3 px-4 font-bold">Keterangan</th>
                <th className="py-3 px-4 font-bold text-center">Poin</th>
                {editable && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4FA] text-sm">
              {filtered.length > 0 ? (
                filtered.map((k) => {
                  const siswa = getSiswaById(k.siswa_id);
                  const isPos = k.jenis === 'Prestasi';
                  return (
                    <tr key={k.id}>
                      <td className="py-3 px-4 text-xs text-[#6E6D86] tabular-nums whitespace-nowrap">
                        {formatTanggalIndo(k.tanggal)}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#23213D]">
                        {siswa ? siswa.nama : 'Siswa'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            isPos ? 'bg-[#E6FAF2] text-[#059669]' : 'bg-[#FFEBE5] text-[#E11D48]'
                          }`}
                        >
                          {k.jenis} • {k.kategori}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6E6D86]">{k.keterangan}</td>
                      <td
                        className={`py-3 px-4 text-center font-extrabold tabular-nums ${
                          isPos ? 'text-[#059669]' : 'text-[#E11D48]'
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {k.poin}
                      </td>
                      {editable && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setDeleting(k)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold"
                          >
                            Hapus
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={editable ? 6 : 5}>
                    <EmptyState title="Belum ada catatan kesiswaan" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Poin Kesiswaan">
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Siswa *</label>
            <select
              required
              value={form.siswa_id}
              onChange={(e) => setForm({ ...form, siswa_id: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
            >
              {scopedSiswa.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.nis})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Jenis</label>
              <select
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value as JenisKesiswaan })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="Prestasi">Prestasi (+)</option>
                <option value="Pelanggaran">Pelanggaran (-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Kategori</label>
              <select
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                {KATEGORI_KESISWAAN.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Besar Poin *</label>
              <input
                type="number"
                min={1}
                required
                value={form.poin}
                onChange={(e) => setForm({ ...form, poin: Number(e.target.value) })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Tanggal</label>
            <input
              type="date"
              required
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Keterangan *</label>
            <textarea
              required
              rows={2}
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
            />
          </div>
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
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Catatan Kesiswaan"
        message="Yakin ingin menghapus catatan poin kesiswaan ini?"
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
