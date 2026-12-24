import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Plus, Trash2, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { KATEGORI_KESISWAAN } from '../lib/constants';
import { formatTanggalIndo } from '../lib/format';
import { kesiswaanSchema } from '../lib/validation';
import type { JenisKesiswaan, Kesiswaan, StatusVerifikasi } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function KesiswaanPage() {
  const { canEdit, hasRole } = useAuth();
  const { data, scopedSiswa, todayISO, getSiswaById, getKelasById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('kesiswaan');
  const canVerify = hasRole('admin') || hasRole('waka_kesiswaan');

  const [tab, setTab] = useState<'catatan' | 'pembinaan'>('catatan');
  const [filterJenis, setFilterJenis] = useState<'' | JenisKesiswaan>('');
  const [filterVerif, setFilterVerif] = useState<'' | StatusVerifikasi>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Kesiswaan | null>(null);
  const [deleting, setDeleting] = useState<Kesiswaan | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    siswa_id: '',
    jenis: 'Prestasi' as JenisKesiswaan,
    kategori: KATEGORI_KESISWAAN[0] as string,
    poin: 10,
    tanggal: todayISO,
    keterangan: '',
    status_verifikasi: 'Terverifikasi' as StatusVerifikasi,
  });

  const scopedIds = useMemo(() => new Set(scopedSiswa.map((s) => s.id)), [scopedSiswa]);

  const filtered = useMemo(() => {
    return data.kesiswaan.filter((k) => {
      if (!scopedIds.has(k.siswa_id) && hasRole('wali_kelas') && !hasRole('admin') && !hasRole('waka_kesiswaan')) {
        return false;
      }
      if (filterJenis && k.jenis !== filterJenis) return false;
      if (filterVerif && (k.status_verifikasi || 'Terverifikasi') !== filterVerif) return false;
      return true;
    });
  }, [data.kesiswaan, scopedIds, hasRole, filterJenis, filterVerif]);

  const siswaPembinaan = useMemo(() => {
    return scopedSiswa
      .map((s) => {
        const logs = data.kesiswaan.filter((k) => k.siswa_id === s.id);
        const netPoin = logs.reduce((acc, l) => acc + Number(l.poin || 0), 0);
        const pelanggaran = logs.filter((l) => l.jenis === 'Pelanggaran').length;
        const alphaCount = data.absensi.filter(
          (a) => a.siswa_id === s.id && a.status === 'Alpha'
        ).length;
        return {
          siswa: s,
          kelas: getKelasById(s.kelas_id)?.nama_kelas ?? '-',
          netPoin,
          pelanggaran,
          alphaCount,
          needsAttention: netPoin < 0 || alphaCount >= 1,
        };
      })
      .filter((item) => item.needsAttention)
      .sort((a, b) => a.netPoin - b.netPoin || b.alphaCount - a.alphaCount);
  }, [scopedSiswa, data.kesiswaan, data.absensi, getKelasById]);

  const pendingCount = useMemo(
    () => data.kesiswaan.filter((k) => k.status_verifikasi === 'Menunggu').length,
    [data.kesiswaan]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      siswa_id: scopedSiswa[0] ? String(scopedSiswa[0].id) : '',
      jenis: 'Prestasi',
      kategori: KATEGORI_KESISWAAN[0],
      poin: 10,
      tanggal: todayISO,
      keterangan: '',
      status_verifikasi: canVerify ? 'Terverifikasi' : 'Menunggu',
    });
    setModalOpen(true);
  };

  const openEdit = (k: Kesiswaan) => {
    setEditing(k);
    setForm({
      siswa_id: String(k.siswa_id),
      jenis: k.jenis,
      kategori: k.kategori,
      poin: Math.abs(Number(k.poin)),
      tanggal: String(k.tanggal).slice(0, 10),
      keterangan: k.keterangan,
      status_verifikasi: k.status_verifikasi || 'Terverifikasi',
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

    const payload = {
      ...parsed.data,
      poin: parsed.data.jenis === 'Prestasi' ? parsed.data.poin : -parsed.data.poin,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateRow('kesiswaan', editing.id, payload);
        showToast('Catatan kesiswaan berhasil diperbarui.');
      } else {
        await insertRow('kesiswaan', payload);
        showToast('Catatan kesiswaan berhasil disimpan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan catatan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (k: Kesiswaan, status: StatusVerifikasi) => {
    try {
      await updateRow('kesiswaan', k.id, { status_verifikasi: status });
      showToast(`Status verifikasi diperbarui menjadi ${status}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memverifikasi catatan.', 'error');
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

  const verifBadge = (st: StatusVerifikasi | undefined) => {
    switch (st) {
      case 'Menunggu':
        return 'bg-amber-500/15 text-amber-600 border border-amber-500/25';
      case 'Ditolak':
        return 'bg-rose-500/15 text-rose-600 border border-rose-500/25';
      default:
        return 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/25';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">
            Kesiswaan, Verifikasi & Pembinaan
          </h1>
          <p className="text-sm text-[#6E6D86]">
            Kelola poin prestasi (+), pelanggaran (-), verifikasi catatan, dan daftar siswa butuh
            pembinaan.
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Catat Poin
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('catatan')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
            tab === 'catatan' ? 'btn-brand' : 'glass-pill'
          }`}
        >
          Catatan Poin {pendingCount > 0 ? `(${pendingCount} menunggu)` : ''}
        </button>
        <button
          type="button"
          onClick={() => setTab('pembinaan')}
          className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
            tab === 'pembinaan' ? 'btn-brand' : 'glass-pill'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Siswa Butuh Pembinaan ({siswaPembinaan.length})
        </button>
      </div>

      {tab === 'catatan' ? (
        <div className="glass-card p-5 space-y-4">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="flex flex-wrap gap-2">
              {(['', 'Prestasi', 'Pelanggaran'] as const).map((j) => (
                <button
                  key={j || 'all'}
                  type="button"
                  onClick={() => setFilterJenis(j)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                    filterJenis === j ? 'btn-brand' : 'glass-pill hover:brightness-95'
                  }`}
                >
                  {j || 'Semua'}
                </button>
              ))}
            </div>
            <select
              value={filterVerif}
              onChange={(e) => setFilterVerif(e.target.value as '' | StatusVerifikasi)}
              className="glass-input px-4 py-2 rounded-full text-xs font-bold"
            >
              <option value="">Semua Verifikasi</option>
              <option value="Menunggu">Menunggu</option>
              <option value="Terverifikasi">Terverifikasi</option>
              <option value="Ditolak">Ditolak</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
            <table className="frosted-table w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="text-[11px] uppercase text-[#6E6D86]">
                  <th className="py-3 px-4 font-bold">Tanggal</th>
                  <th className="py-3 px-4 font-bold">Siswa</th>
                  <th className="py-3 px-4 font-bold">Jenis & Kategori</th>
                  <th className="py-3 px-4 font-bold">Keterangan</th>
                  <th className="py-3 px-4 font-bold text-center">Poin</th>
                  <th className="py-3 px-4 font-bold">Verifikasi</th>
                  {editable && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="text-sm">
                {filtered.length > 0 ? (
                  filtered.map((k) => {
                    const siswa = getSiswaById(k.siswa_id);
                    const isPos = k.jenis === 'Prestasi';
                    const verif = k.status_verifikasi || 'Terverifikasi';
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
                              isPos
                                ? 'bg-[#E6FAF2] text-[#059669]'
                                : 'bg-[#FFEBE5] text-[#E11D48]'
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
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${verifBadge(
                              verif
                            )}`}
                          >
                            {verif}
                          </span>
                        </td>
                        {editable && (
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                            {canVerify && verif === 'Menunggu' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleVerify(k, 'Terverifikasi')}
                                  className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 cursor-pointer"
                                  title="Setujui / Verifikasi"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleVerify(k, 'Ditolak')}
                                  className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 cursor-pointer"
                                  title="Tolak"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(k)}
                              className="p-1.5 rounded-lg bg-[#E7F1FF] text-[#2563EB] cursor-pointer"
                              aria-label="Edit catatan"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(k)}
                              className="p-1.5 rounded-lg bg-[#FFEBE5] text-[#E05A40] cursor-pointer"
                              aria-label="Hapus catatan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={editable ? 7 : 6}>
                      <EmptyState title="Belum ada catatan kesiswaan" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="glass-card p-5 space-y-3">
          <div>
            <h2 className="text-base font-extrabold text-[#23213D]">
              Daftar Siswa Butuh Pembinaan
            </h2>
            <p className="text-xs text-[#6E6D86]">
              Otomatis menampilkan siswa dengan akumulasi poin negatif atau tercatat Alpha.
            </p>
          </div>
          {siswaPembinaan.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {siswaPembinaan.map(({ siswa, kelas, netPoin, pelanggaran, alphaCount }) => (
                <div
                  key={siswa.id}
                  className="p-4 rounded-2xl border space-y-2"
                  style={{
                    background: 'rgba(244, 63, 94, 0.08)',
                    borderColor: 'rgba(244, 63, 94, 0.25)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-[#23213D]">{siswa.nama}</div>
                      <div className="text-[11px] text-[#6E6D86] font-mono">
                        NIS {siswa.nis} • {kelas}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-600 tabular-nums">
                      {netPoin} poin
                    </span>
                  </div>
                  <div className="flex gap-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-white/70 text-[#E11D48] tabular-nums">
                      {pelanggaran} Pelanggaran
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/70 text-[#B45309] tabular-nums">
                      {alphaCount} Alpha
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Tidak ada siswa dalam kategori pembinaan"
              description="Seluruh siswa dalam pantauan saat ini memiliki catatan baik."
            />
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Catatan Kesiswaan' : 'Catat Poin Kesiswaan'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Siswa *</label>
            <select
              required
              value={form.siswa_id}
              onChange={(e) => setForm({ ...form, siswa_id: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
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
                className="glass-input w-full px-3 py-2.5 rounded-2xl text-sm"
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
                className="glass-input w-full px-3 py-2.5 rounded-2xl text-sm"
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
                className="glass-input w-full px-3 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>
            {canVerify && (
              <div>
                <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                  Status Verifikasi
                </label>
                <select
                  value={form.status_verifikasi}
                  onChange={(e) =>
                    setForm({ ...form, status_verifikasi: e.target.value as StatusVerifikasi })
                  }
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                >
                  <option value="Menunggu">Menunggu</option>
                  <option value="Terverifikasi">Terverifikasi</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Keterangan *</label>
            <textarea
              required
              rows={2}
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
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
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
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
