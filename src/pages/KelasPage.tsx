import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { kelasSchema } from '../lib/validation';
import type { Jurusan, Kelas, Tingkat } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function KelasPage() {
  const { canEdit } = useAuth();
  const { data, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('kelas');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Kelas | null>(null);
  const [deleting, setDeleting] = useState<Kelas | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama_kelas: '',
    tingkat: 'X' as Tingkat,
    jurusan: 'Umum' as Jurusan,
    wali_kelas: '',
    kapasitas: 32,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ nama_kelas: '', tingkat: 'X', jurusan: 'Umum', wali_kelas: '', kapasitas: 32 });
    setModalOpen(true);
  };

  const openEdit = (k: Kelas) => {
    setEditing(k);
    setForm({
      nama_kelas: k.nama_kelas,
      tingkat: k.tingkat,
      jurusan: k.jurusan,
      wali_kelas: k.wali_kelas || '',
      kapasitas: k.kapasitas || 32,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = kelasSchema.safeParse({ ...form, kapasitas: Number(form.kapasitas) });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data kelas.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateRow('kelas', editing.id, parsed.data);
        showToast('Data kelas berhasil diperbarui.');
      } else {
        await insertRow('kelas', parsed.data);
        showToast('Kelas baru berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan kelas.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('kelas', deleting.id);
      showToast('Kelas berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus kelas.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const jurusanPill = (j: Jurusan) => {
    switch (j) {
      case 'Umum':
        return 'bg-[#E7F1FF] text-[#2563EB]';
      case 'IPA':
        return 'bg-[#EFEAFF] text-[#6D58C8]';
      case 'IPS':
        return 'bg-[#FFEBE5] text-[#E05A40]';
      default:
        return 'bg-[#FFF5D9] text-[#B45309]';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Manajemen Kelas</h1>
          <p className="text-sm text-[#6E6D86]">
            Kelola rombongan belajar, wali kelas, dan kapasitas ruang.
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> Tambah Kelas
          </button>
        )}
      </div>

      {data.kelas.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.kelas.map((k) => {
            const jumlah = data.siswa.filter((s) => s.kelas_id === k.id).length;
            const pct = Math.min(100, Math.round((jumlah / (k.kapasitas || 32)) * 100));
            return (
              <div key={k.id} className="soft-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold ${jurusanPill(
                      k.jurusan
                    )}`}
                  >
                    {k.jurusan}
                  </span>
                  <span className="text-xs font-semibold text-[#6E6D86]">Tingkat {k.tingkat}</span>
                </div>
                <h3 className="text-xl font-extrabold text-[#23213D]">{k.nama_kelas}</h3>
                <div className="text-xs text-[#6E6D86]">
                  Wali: <strong className="text-[#23213D]">{k.wali_kelas || '-'}</strong>
                </div>
                <div className="h-2 rounded-full bg-[#F3F4FA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#846EDE] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="pt-2 border-t border-[#F0F0F7] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#6E6D86] tabular-nums">
                    {jumlah} / {k.kapasitas || 32} Siswa
                  </span>
                  {editable && (
                    <div className="space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(k)}
                        className="text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(k)}
                        className="text-xs font-bold text-[#E05A40] hover:underline"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="soft-card p-8">
          <EmptyState title="Belum ada rombongan belajar" description="Tambahkan kelas pertama Anda." />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Kelas' : 'Tambah Kelas Baru'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Nama Kelas *</label>
            <input
              required
              placeholder="Contoh: X IPA 1"
              value={form.nama_kelas}
              onChange={(e) => setForm({ ...form, nama_kelas: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Tingkat</label>
              <select
                value={form.tingkat}
                onChange={(e) => setForm({ ...form, tingkat: e.target.value as Tingkat })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="X">X</option>
                <option value="XI">XI</option>
                <option value="XII">XII</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Jurusan</label>
              <select
                value={form.jurusan}
                onChange={(e) => setForm({ ...form, jurusan: e.target.value as Jurusan })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="Umum">Umum</option>
                <option value="IPA">IPA</option>
                <option value="IPS">IPS</option>
                <option value="Keagamaan">Keagamaan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Kapasitas</label>
              <input
                type="number"
                min={1}
                max={60}
                value={form.kapasitas}
                onChange={(e) => setForm({ ...form, kapasitas: Number(e.target.value) })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Wali Kelas</label>
            <input
              value={form.wali_kelas}
              onChange={(e) => setForm({ ...form, wali_kelas: e.target.value })}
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
        title="Hapus Kelas"
        message={`Yakin ingin menghapus kelas "${deleting?.nama_kelas ?? ''}"? Jadwal di kelas ini ikut terhapus.`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
