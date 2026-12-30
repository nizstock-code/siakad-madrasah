import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { estimateJpFromJam } from '../lib/scheduleUtils';
import { guruSchema } from '../lib/validation';
import type { Guru, StatusGuru } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function GuruPage() {
  const { canEdit } = useAuth();
  const { data, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('guru');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Guru | null>(null);
  const [deleting, setDeleting] = useState<Guru | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nip: '',
    nama: '',
    mapel: '',
    jabatan: 'Guru Mapel',
    no_hp: '',
    status: 'Aktif' as StatusGuru,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.guru.filter(
      (g) =>
        !q ||
        g.nama.toLowerCase().includes(q) ||
        g.mapel.toLowerCase().includes(q) ||
        (g.nip ?? '').toLowerCase().includes(q)
    );
  }, [data.guru, search]);

  const totalJpByGuru = useMemo(() => {
    const map = new Map<string, number>();
    data.jadwal.forEach((j) => {
      const key = j.guru_nama.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + estimateJpFromJam(j.jam));
    });
    return map;
  }, [data.jadwal]);

  const openCreate = () => {
    setEditing(null);
    setForm({ nip: '', nama: '', mapel: '', jabatan: 'Guru Mapel', no_hp: '', status: 'Aktif' });
    setModalOpen(true);
  };

  const openEdit = (g: Guru) => {
    setEditing(g);
    setForm({
      nip: g.nip ?? '',
      nama: g.nama,
      mapel: g.mapel,
      jabatan: g.jabatan || 'Guru Mapel',
      no_hp: g.no_hp ?? '',
      status: g.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = guruSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data guru.', 'error');
      return;
    }

    const payload = {
      ...parsed.data,
      nip: parsed.data.nip ? parsed.data.nip : null,
      no_hp: parsed.data.no_hp || '',
    };

    setSaving(true);
    try {
      if (editing) {
        await updateRow('guru', editing.id, payload);
        showToast('Data guru berhasil diperbarui.');
      } else {
        await insertRow('guru', payload);
        showToast('Guru baru berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan data guru.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('guru', deleting.id);
      showToast('Data guru berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus data guru.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Data Guru & Staf</h1>
          <p className="text-sm text-[#6E6D86]">
            {editable
              ? 'Kelola tenaga pendidik, NIP, dan mata pelajaran.'
              : 'Mode Monitoring (Read-Only).'}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> Tambah Guru
          </button>
        )}
      </div>

      <div className="soft-card p-5 space-y-4">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-[#6E6D86] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama guru, NIP, atau mapel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F3F4FA] text-sm outline-none focus:ring-2 focus:ring-[#846EDE]/40"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#6E6D86] border-b border-[#F0F0F7]">
                <th className="py-3 px-4 font-bold">Nama Guru</th>
                <th className="py-3 px-4 font-bold">NIP</th>
                <th className="py-3 px-4 font-bold">Mata Pelajaran</th>
                <th className="py-3 px-4 font-bold text-center">Beban JP</th>
                <th className="py-3 px-4 font-bold">Jabatan</th>
                <th className="py-3 px-4 font-bold">Status</th>
                {editable && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4FA] text-sm">
              {filtered.length > 0 ? (
                filtered.map((g) => {
                  const jp = totalJpByGuru.get(g.nama.trim().toLowerCase()) ?? 0;
                  return (
                  <tr key={g.id} className="hover:bg-[#F9F9FE] transition-colors">
                    <td className="py-3 px-4 font-bold text-[#23213D]">{g.nama}</td>
                    <td className="py-3 px-4 text-xs text-[#6E6D86] font-mono tabular-nums">
                      {g.nip || '-'}
                    </td>
                    <td className="py-3 px-4">{g.mapel}</td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums ${
                          jp > 0
                            ? 'bg-[#E7F1FF] text-[#2563EB]'
                            : 'bg-[#F3F4FA] text-[#6E6D86]'
                        }`}
                      >
                        {jp} JP
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#EFEAFF] text-[#6D58C8]">
                        {g.jabatan || 'Guru Mapel'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          g.status === 'Aktif'
                            ? 'bg-[#E6FAF2] text-[#059669]'
                            : 'bg-[#FFF5D9] text-[#B45309]'
                        }`}
                      >
                        {g.status}
                      </span>
                    </td>
                    {editable && (
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(g)}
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
                  <td colSpan={editable ? 7 : 6}>
                    <EmptyState title="Tidak ada data guru ditemukan" />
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
        title={editing ? 'Edit Data Guru' : 'Tambah Guru Baru'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Nama Lengkap *</label>
            <input
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none focus:ring-2 focus:ring-[#846EDE]/40"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NIP</label>
              <input
                value={form.nip}
                onChange={(e) => setForm({ ...form, nip: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Mata Pelajaran *
              </label>
              <input
                required
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Jabatan</label>
              <input
                value={form.jabatan}
                onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StatusGuru })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
                <option value="Pensiun">Pensiun</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">No. HP</label>
            <input
              value={form.no_hp}
              onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none"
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
        title="Hapus Data Guru"
        message={`Yakin ingin menghapus "${deleting?.nama ?? ''}" dari daftar guru?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
