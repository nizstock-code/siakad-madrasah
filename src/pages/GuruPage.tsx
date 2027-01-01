import { useMemo, useState, type FormEvent } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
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
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            Data Guru &amp; Staf
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
            {editable
              ? 'Kelola tenaga pendidik, NIP, mata pelajaran, dan beban jam mengajar.'
              : 'Mode Monitoring (Read-Only).'}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-4 sm:px-5 py-2.5 rounded-full text-xs font-bold shadow-sm inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Tambah Guru
          </button>
        )}
      </div>

      <div className="glass-card p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="relative max-w-sm">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--ink-soft)' }}
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Cari guru"
            placeholder="Cari nama guru, NIP, atau mapel…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="glass-input w-full pl-9 pr-3.5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="Tidak ada data guru ditemukan" />
        ) : (
          <>
            {/* Tampilan Mobile Kompak (< 768px) — Tanpa Scroll Kanan */}
            <div
              className="md:hidden divide-y rounded-2xl border overflow-hidden"
              style={{ borderColor: 'var(--row-divider)', background: 'var(--surface-subtle)' }}
            >
              {filtered.map((g) => {
                const jp = totalJpByGuru.get(g.nama.trim().toLowerCase()) ?? 0;
                return (
                  <div key={g.id} className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                          {g.nama}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 tabular-nums ${
                            jp > 0
                              ? 'bg-sky-500/15 text-sky-700'
                              : 'bg-slate-500/10 text-slate-600'
                          }`}
                        >
                          {jp} JP
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--brand)' }}>
                        {g.mapel}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[10.5px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        <span>{g.jabatan || 'Guru Mapel'}</span>
                        {g.nip && <span className="font-mono">• NIP {g.nip}</span>}
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold ${
                            g.status === 'Aktif'
                              ? 'bg-emerald-500/15 text-emerald-700'
                              : 'bg-amber-500/15 text-amber-700'
                          }`}
                        >
                          {g.status}
                        </span>
                      </div>
                    </div>

                    {editable && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          aria-label={`Edit ${g.nama}`}
                          className="p-1.5 rounded-lg bg-sky-500/15 text-sky-700 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(g)}
                          aria-label={`Hapus ${g.nama}`}
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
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
                    <th className="py-3 px-4 font-bold">Nama Guru</th>
                    <th className="py-3 px-3 font-bold">NIP</th>
                    <th className="py-3 px-3 font-bold">Mata Pelajaran</th>
                    <th className="py-3 px-3 font-bold text-center">Beban JP</th>
                    <th className="py-3 px-3 font-bold">Jabatan</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    {editable && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y text-sm" style={{ borderColor: 'var(--row-divider)' }}>
                  {filtered.map((g) => {
                    const jp = totalJpByGuru.get(g.nama.trim().toLowerCase()) ?? 0;
                    return (
                      <tr key={g.id} className="hover:bg-black/[0.02] transition-colors">
                        <td className="py-2.5 px-4 font-bold" style={{ color: 'var(--ink)' }}>
                          {g.nama}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {g.nip || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-xs sm:text-sm" style={{ color: 'var(--ink)' }}>
                          {g.mapel}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums ${
                              jp > 0
                                ? 'bg-sky-500/15 text-sky-700'
                                : 'bg-slate-500/10 text-slate-600'
                            }`}
                          >
                            {jp} JP
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                            style={{
                              background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                              color: 'var(--brand)',
                            }}
                          >
                            {g.jabatan || 'Guru Mapel'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              g.status === 'Aktif'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : 'bg-amber-500/15 text-amber-700'
                            }`}
                          >
                            {g.status}
                          </span>
                        </td>
                        {editable && (
                          <td className="py-2.5 px-4 text-right space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEdit(g)}
                              className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 text-sky-700 text-xs font-bold hover:bg-sky-500/25 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(g)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 text-xs font-bold hover:bg-rose-500/25 cursor-pointer"
                            >
                              Hapus
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Guru' : 'Tambah Guru Baru'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label htmlFor="guru-nama" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
              Nama Lengkap *
            </label>
            <input
              id="guru-nama"
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="guru-nip" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                NIP
              </label>
              <input
                id="guru-nip"
                value={form.nip}
                onChange={(e) => setForm({ ...form, nip: e.target.value })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="guru-mapel" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Mata Pelajaran *
              </label>
              <input
                id="guru-mapel"
                required
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="guru-jabatan" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Jabatan
              </label>
              <input
                id="guru-jabatan"
                value={form.jabatan}
                onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="guru-status" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Status
              </label>
              <select
                id="guru-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StatusGuru })}
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
              >
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
                <option value="Pensiun">Pensiun</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="guru-hp" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
              No. HP
            </label>
            <input
              id="guru-hp"
              type="tel"
              value={form.no_hp}
              onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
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
