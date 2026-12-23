import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { siswaSchema } from '../lib/validation';
import type { JenisKelamin, Siswa, StatusSiswa } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { RaporModal } from '../components/ui/RaporModal';

const PAGE_SIZE = 10;

export function SiswaPage() {
  const { profile, canEdit } = useAuth();
  const { data, scopedSiswa, getKelasById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('siswa');

  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Siswa | null>(null);
  const [saving, setSaving] = useState(false);
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Siswa | null>(null);

  const [form, setForm] = useState({
    nis: '',
    nisn: '',
    nama: '',
    jk: 'L' as JenisKelamin,
    kelas_id: '',
    no_hp: '',
    status: 'Aktif' as StatusSiswa,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedSiswa.filter((s) => {
      const matchQ =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nisn ?? '').toLowerCase().includes(q);
      const matchK = !filterKelas || String(s.kelas_id) === filterKelas;
      const matchS = !filterStatus || s.status === filterStatus;
      return matchQ && matchK && matchS;
    });
  }, [scopedSiswa, search, filterKelas, filterStatus]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nis: '',
      nisn: '',
      nama: '',
      jk: 'L',
      kelas_id: data.kelas[0] ? String(data.kelas[0].id) : '',
      no_hp: '',
      status: 'Aktif',
    });
    setModalOpen(true);
  };

  const openEdit = (s: Siswa) => {
    setEditing(s);
    setForm({
      nis: s.nis,
      nisn: s.nisn ?? '',
      nama: s.nama,
      jk: s.jk,
      kelas_id: s.kelas_id ? String(s.kelas_id) : '',
      no_hp: s.no_hp ?? '',
      status: s.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = siswaSchema.safeParse({
      nis: form.nis,
      nisn: form.nisn,
      nama: form.nama,
      jk: form.jk,
      kelas_id: form.kelas_id ? Number(form.kelas_id) : null,
      no_hp: form.no_hp,
      status: form.status,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data siswa.', 'error');
      return;
    }

    const payload = {
      ...parsed.data,
      nisn: parsed.data.nisn ? parsed.data.nisn : null,
      no_hp: parsed.data.no_hp || '',
    };

    setSaving(true);
    try {
      if (editing) {
        await updateRow('siswa', editing.id, payload);
        showToast('Data siswa berhasil diperbarui.');
      } else {
        await insertRow('siswa', payload);
        showToast('Siswa baru berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('siswa', deleting.id);
      showToast('Data siswa berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus siswa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = (st: StatusSiswa) => {
    switch (st) {
      case 'Aktif':
        return 'bg-[#E6FAF2] text-[#059669]';
      case 'Lulus':
        return 'bg-[#E7F1FF] text-[#2563EB]';
      case 'Pindah':
        return 'bg-[#FFF5D9] text-[#B45309]';
      default:
        return 'bg-[#FFEBE5] text-[#E11D48]';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">
            {profile?.role === 'wali_kelas'
              ? `Siswa Kelas Binaan (${profile.kelas_binaan || '-'})`
              : 'Data Siswa'}
          </h1>
          <p className="text-sm text-[#6E6D86]">
            {editable
              ? 'Kelola biodata siswa, NIS/NISN, kelas, dan status aktif.'
              : 'Mode Monitoring (Read-Only).'}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start transition"
          >
            <Plus className="w-4 h-4" /> Tambah Siswa
          </button>
        )}
      </div>

      <div className="soft-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6E6D86] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama, NIS, atau NISN..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F3F4FA] text-sm outline-none focus:ring-2 focus:ring-[#846EDE]/40"
            />
          </div>
          {profile?.role !== 'wali_kelas' && (
            <select
              value={filterKelas}
              onChange={(e) => {
                setFilterKelas(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2.5 rounded-full bg-[#F3F4FA] text-sm font-medium outline-none"
            >
              <option value="">Semua Kelas</option>
              {data.kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
          )}
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2.5 rounded-full bg-[#F3F4FA] text-sm font-medium outline-none"
          >
            <option value="">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Lulus">Lulus</option>
            <option value="Pindah">Pindah</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#6E6D86] border-b border-[#F0F0F7]">
                <th className="py-3 px-4 font-bold">Nama Siswa</th>
                <th className="py-3 px-4 font-bold">NIS / NISN</th>
                <th className="py-3 px-4 font-bold">L/P</th>
                <th className="py-3 px-4 font-bold">Kelas</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4FA] text-sm">
              {paginated.length > 0 ? (
                paginated.map((s) => {
                  const kelas = getKelasById(s.kelas_id);
                  return (
                    <tr key={s.id} className="hover:bg-[#F9F9FE] transition-colors">
                      <td className="py-3 px-4 font-bold text-[#23213D]">{s.nama}</td>
                      <td className="py-3 px-4 text-xs text-[#6E6D86] font-mono tabular-nums">
                        {s.nis}
                        {s.nisn ? ` / ${s.nisn}` : ''}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#6E6D86]">{s.jk}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#EFEAFF] text-[#6D58C8]">
                          {kelas ? kelas.nama_kelas : '-'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${statusBadge(
                            s.status
                          )}`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setRaporSiswaId(s.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#E6FAF2] text-[#059669] text-xs font-bold hover:bg-[#CDF5E5]"
                        >
                          Rapor
                        </button>
                        {editable && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold hover:bg-[#D4E6FF]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(s)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold hover:bg-[#FFDAD0]"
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
                  <td colSpan={6}>
                    <EmptyState
                      title="Tidak ada data siswa ditemukan"
                      description="Ubah kata kunci pencarian atau tambahkan siswa baru."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0F0F7] text-xs text-[#6E6D86]">
          <span className="tabular-nums">
            Menampilkan {paginated.length} dari {filtered.length} siswa
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-full bg-[#F3F4FA] hover:bg-[#E7E9F5] disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-bold text-[#23213D] tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-full bg-[#F3F4FA] hover:bg-[#E7E9F5] disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NIS *</label>
              <input
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none focus:ring-2 focus:ring-[#846EDE]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NISN</label>
              <input
                value={form.nisn}
                onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none focus:ring-2 focus:ring-[#846EDE]/40"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Nama Lengkap *</label>
            <input
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none focus:ring-2 focus:ring-[#846EDE]/40"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">L/P</label>
              <select
                value={form.jk}
                onChange={(e) => setForm({ ...form, jk: e.target.value as JenisKelamin })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="L">L</option>
                <option value="P">P</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Kelas</label>
              <select
                value={form.kelas_id}
                onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="">Belum ditempatkan</option>
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StatusSiswa })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              >
                <option value="Aktif">Aktif</option>
                <option value="Lulus">Lulus</option>
                <option value="Pindah">Pindah</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">No. HP / Wali</label>
            <input
              value={form.no_hp}
              onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
              placeholder="08xxxxxxxxxx"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none focus:ring-2 focus:ring-[#846EDE]/40"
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

      <RaporModal siswaId={raporSiswaId} onClose={() => setRaporSiswaId(null)} />

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Data Siswa"
        message={`Yakin ingin menghapus "${deleting?.nama ?? ''}"? Data absensi, nilai, dan kesiswaan terkait juga akan terhapus.`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
