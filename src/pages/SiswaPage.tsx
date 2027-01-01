import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Edit3, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { siswaSchema } from '../lib/validation';
import type { JenisKelamin, Siswa, StatusSiswa } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { RaporModal } from '../components/ui/RaporModal';

const PAGE_SIZE = 12;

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
        return 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/25';
      case 'Lulus':
        return 'bg-sky-500/15 text-sky-700 border border-sky-500/25';
      case 'Pindah':
        return 'bg-amber-500/15 text-amber-700 border border-amber-500/25';
      default:
        return 'bg-rose-500/15 text-rose-700 border border-rose-500/25';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            {profile?.role === 'wali_kelas'
              ? `Siswa Kelas Binaan (${profile.kelas_binaan || '-'})`
              : 'Data Siswa'}
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
            {editable
              ? 'Kelola biodata siswa, NIS/NISN, kelas, dan status aktif.'
              : 'Mode Monitoring (Read-Only).'}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-4 sm:px-5 py-2.5 rounded-full text-xs font-bold shadow-sm inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Tambah Siswa
          </button>
        )}
      </div>

      <div className="glass-card p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--ink-soft)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Cari siswa"
              placeholder="Cari nama, NIS, atau NISN…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="glass-input w-full pl-9 pr-3.5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm"
            />
          </div>
          {profile?.role !== 'wali_kelas' && (
            <select
              aria-label="Filter kelas siswa"
              value={filterKelas}
              onChange={(e) => {
                setFilterKelas(e.target.value);
                setPage(1);
              }}
              className="glass-input px-3.5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-medium"
            >
              <option value="">Semua Kelas</option>
              {data.kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  Kelas {k.nama_kelas}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter status siswa"
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="glass-input px-3.5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-medium"
          >
            <option value="">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Lulus">Lulus</option>
            <option value="Pindah">Pindah</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            title="Tidak ada data siswa ditemukan"
            description="Ubah kata kunci pencarian atau tambahkan siswa baru."
          />
        ) : (
          <>
            {/* Tampilan Mobile Kompak (< 768px) — Tanpa Scroll Kanan */}
            <div
              className="md:hidden divide-y rounded-2xl border overflow-hidden"
              style={{ borderColor: 'var(--row-divider)', background: 'var(--surface-subtle)' }}
            >
              {paginated.map((s) => {
                const kelas = getKelasById(s.kelas_id);
                return (
                  <div key={s.id} className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold shrink-0"
                          style={{
                            background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                            color: 'var(--brand)',
                          }}
                        >
                          {kelas ? kelas.nama_kelas : '-'}
                        </span>
                        <span className="font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                          {s.nama}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        <span className="font-mono">NIS {s.nis}</span>
                        <span>• {s.jk}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold ${statusBadge(s.status)}`}>
                          {s.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRaporSiswaId(s.id)}
                        aria-label={`Rapor ${s.nama}`}
                        className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3 h-3" aria-hidden="true" />
                        Rapor
                      </button>
                      {editable && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit ${s.nama}`}
                            className="p-1.5 rounded-lg bg-sky-500/15 text-sky-700 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(s)}
                            aria-label={`Hapus ${s.nama}`}
                            className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tampilan Tabel Desktop (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className="text-[11px] uppercase tracking-wider border-b"
                    style={{ color: 'var(--ink-muted)', borderColor: 'var(--row-divider)' }}
                  >
                    <th className="py-3 px-4 font-bold">Nama Siswa</th>
                    <th className="py-3 px-3 font-bold">NIS / NISN</th>
                    <th className="py-3 px-3 font-bold">L/P</th>
                    <th className="py-3 px-3 font-bold">Kelas</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm" style={{ borderColor: 'var(--row-divider)' }}>
                  {paginated.map((s) => {
                    const kelas = getKelasById(s.kelas_id);
                    return (
                      <tr key={s.id} className="hover:bg-black/[0.02] transition-colors">
                        <td className="py-2.5 px-4 font-bold" style={{ color: 'var(--ink)' }}>
                          {s.nama}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {s.nis}
                          {s.nisn ? ` / ${s.nisn}` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                          {s.jk}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                            style={{
                              background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                              color: 'var(--brand)',
                            }}
                          >
                            {kelas ? kelas.nama_kelas : '-'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${statusBadge(s.status)}`}>
                            {s.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setRaporSiswaId(s.id)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 text-xs font-bold hover:bg-emerald-500/25 cursor-pointer"
                          >
                            Rapor
                          </button>
                          {editable && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 text-sky-700 text-xs font-bold hover:bg-sky-500/25 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(s)}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 text-xs font-bold hover:bg-rose-500/25 cursor-pointer"
                              >
                                Hapus
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs"
          style={{ borderColor: 'var(--row-divider)', color: 'var(--ink-muted)' }}
        >
          <span className="tabular-nums">
            Menampilkan {paginated.length} dari {filtered.length} siswa
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="glass-pill p-1.5 rounded-full disabled:opacity-40 cursor-pointer"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="glass-pill p-1.5 rounded-full disabled:opacity-40 cursor-pointer"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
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
              <label htmlFor="siswa-nis" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                NIS *
              </label>
              <input
                id="siswa-nis"
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="siswa-nisn" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                NISN
              </label>
              <input
                id="siswa-nisn"
                value={form.nisn}
                onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label htmlFor="siswa-nama" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
              Nama Lengkap *
            </label>
            <input
              id="siswa-nama"
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="siswa-jk" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                L/P
              </label>
              <select
                id="siswa-jk"
                value={form.jk}
                onChange={(e) => setForm({ ...form, jk: e.target.value as JenisKelamin })}
                className="glass-input w-full px-3 py-2.5 rounded-2xl text-sm"
              >
                <option value="L">L</option>
                <option value="P">P</option>
              </select>
            </div>
            <div>
              <label htmlFor="siswa-kelas" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Kelas
              </label>
              <select
                id="siswa-kelas"
                value={form.kelas_id}
                onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                className="glass-input w-full px-3 py-2.5 rounded-2xl text-sm"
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
              <label htmlFor="siswa-status" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Status
              </label>
              <select
                id="siswa-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StatusSiswa })}
                className="glass-input w-full px-3 py-2.5 rounded-2xl text-sm"
              >
                <option value="Aktif">Aktif</option>
                <option value="Lulus">Lulus</option>
                <option value="Pindah">Pindah</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="siswa-hp" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
              No. HP / Wali
            </label>
            <input
              id="siswa-hp"
              type="tel"
              value={form.no_hp}
              onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
              placeholder="08xxxxxxxxxx…"
              className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm font-mono tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan…' : 'Simpan'}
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
