import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { KATEGORI_PENGUMUMAN } from '../lib/constants';
import { formatTanggalIndo } from '../lib/format';
import { pengumumanSchema } from '../lib/validation';
import type { KategoriPengumuman, Pengumuman } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function PengumumanPage() {
  const { canEdit } = useAuth();
  const { data, todayISO, insertRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('pengumuman');
  const [filterKat, setFilterKat] = useState<'' | KategoriPengumuman>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<Pengumuman | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    judul: '',
    kategori: 'Akademik' as KategoriPengumuman,
    isi: '',
    tanggal: todayISO,
  });

  const filtered = useMemo(() => {
    return data.pengumuman.filter((p) => !filterKat || p.kategori === filterKat);
  }, [data.pengumuman, filterKat]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = pengumumanSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali pengumuman.', 'error');
      return;
    }

    setSaving(true);
    try {
      await insertRow('pengumuman', parsed.data);
      showToast('Pengumuman berhasil diterbitkan.');
      setModalOpen(false);
      setForm({ judul: '', kategori: 'Akademik', isi: '', tanggal: todayISO });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menerbitkan pengumuman.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('pengumuman', deleting.id);
      showToast('Pengumuman berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus pengumuman.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Pengumuman Akademik</h1>
          <p className="text-sm text-[#6E6D86]">Informasi resmi madrasah untuk seluruh sivitas.</p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> Buat Pengumuman
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {(['', ...KATEGORI_PENGUMUMAN] as const).map((k) => (
          <button
            key={k || 'all'}
            type="button"
            onClick={() => setFilterKat(k)}
            className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
              filterKat === k
                ? 'bg-[#846EDE] text-white shadow-sm'
                : 'bg-white text-[#6E6D86] shadow-[var(--shadow-soft)] hover:bg-[#EFEAFF]'
            }`}
          >
            {k || 'Semua'}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="soft-card p-5 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#EFEAFF] text-[#6D58C8]">
                    {p.kategori}
                  </span>
                  <span className="text-xs text-[#6E6D86] tabular-nums">
                    {formatTanggalIndo(p.tanggal)}
                  </span>
                </div>
                <h3 className="text-[16px] font-extrabold text-[#23213D]">{p.judul}</h3>
                <p className="text-sm text-[#6E6D86] mt-1 leading-relaxed">{p.isi}</p>
              </div>
              {editable && (
                <div className="pt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDeleting(p)}
                    className="px-3 py-1 rounded-full bg-[#FFEBE5] text-[#E05A40] text-xs font-bold"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="soft-card p-8">
          <EmptyState title="Belum ada pengumuman" />
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Pengumuman Baru">
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Judul *</label>
            <input
              required
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Kategori</label>
              <select
                value={form.kategori}
                onChange={(e) =>
                  setForm({ ...form, kategori: e.target.value as KategoriPengumuman })
                }
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                {KATEGORI_PENGUMUMAN.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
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
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Isi *</label>
            <textarea
              required
              rows={3}
              value={form.isi}
              onChange={(e) => setForm({ ...form, isi: e.target.value })}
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
              {saving ? 'Menerbitkan...' : 'Terbitkan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Pengumuman"
        message={`Hapus pengumuman "${deleting?.judul ?? ''}"?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
