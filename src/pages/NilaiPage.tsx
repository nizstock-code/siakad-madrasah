import { useMemo, useState, type FormEvent } from 'react';
import { FileText, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  const { profile, canEdit, hasRole, isDualRole } = useAuth();
  const { data, scopedSiswa, getSiswaById, getKelasById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('nilai');
  const [query, setQuery] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterSemester, setFilterSemester] = useState<'' | Semester>('');
  const [filterMapel, setFilterMapel] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Nilai | null>(null);
  const [deleting, setDeleting] = useState<Nilai | null>(null);
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);
  const [raporSemester, setRaporSemester] = useState<Semester | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const isGuruOnly =
    hasRole('guru') &&
    !isDualRole &&
    !hasRole('admin') &&
    !hasRole('waka_kurikulum') &&
    !hasRole('kepsek') &&
    !hasRole('wali_kelas');

  const isWaliOnly =
    hasRole('wali_kelas') &&
    !hasRole('admin') &&
    !hasRole('waka_kurikulum') &&
    !hasRole('kepsek');

  const mapelOptions =
    isGuruOnly && profile?.mapel_ampu ? [profile.mapel_ampu] : [...MAPEL_LIST];

  const activeSiswaOptions = useMemo(
    () => scopedSiswa.filter((s) => s.status === 'Aktif'),
    [scopedSiswa]
  );

  const [form, setForm] = useState({
    siswa_id: '',
    mapel: mapelOptions[0] ?? MAPEL_LIST[0],
    semester: data.pengaturan.semester_aktif as Semester,
    tugas: 85,
    uts: 84,
    uas: 88,
    catatan_wali: '',
  });

  const filtered = useMemo(() => {
    const scopedIds = new Set(scopedSiswa.map((s) => s.id));
    const q = query.trim().toLowerCase();
    return data.nilai.filter((n) => {
      if (
        isGuruOnly &&
        profile?.mapel_ampu &&
        n.mapel.toLowerCase() !== profile.mapel_ampu.toLowerCase()
      ) {
        return false;
      }
      if (isWaliOnly && !scopedIds.has(n.siswa_id)) {
        return false;
      }
      if (filterSemester && n.semester !== filterSemester) return false;
      if (filterMapel && n.mapel !== filterMapel) return false;

      const siswa = getSiswaById(n.siswa_id);
      if (filterKelas && String(siswa?.kelas_id ?? '') !== filterKelas) return false;
      if (q) {
        const nama = (siswa?.nama ?? '').toLowerCase();
        const nis = (siswa?.nis ?? '').toLowerCase();
        if (!nama.includes(q) && !nis.includes(q) && !n.mapel.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [
    data.nilai,
    profile,
    scopedSiswa,
    isGuruOnly,
    isWaliOnly,
    filterSemester,
    filterMapel,
    filterKelas,
    query,
    getSiswaById,
  ]);

  const previewAkhir = calcNilaiAkhir(form.tugas, form.uts, form.uas);
  const showCatatanField = hasRole('admin') || hasRole('wali_kelas') || hasRole('waka_kurikulum');

  const openCreate = () => {
    setEditing(null);
    const defaultSiswa = activeSiswaOptions[0] ?? scopedSiswa[0];
    setForm({
      siswa_id: defaultSiswa ? String(defaultSiswa.id) : '',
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

  const openRapor = (siswaId: number, sem: Semester) => {
    setRaporSiswaId(siswaId);
    setRaporSemester(sem);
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
        showToast('Nilai siswa berhasil diperbarui.');
      } else {
        await insertRow('nilai', parsed.data);
        showToast('Nilai siswa berhasil disimpan.');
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
            Nilai Akhir dihitung otomatis: 30% Tugas + 30% UTS + 40% UAS.
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Input Nilai
          </button>
        )}
      </div>

      <div className="glass-card p-4 sm:p-5 space-y-4">
        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-2.5">
          <div className="relative sm:col-span-2 lg:w-64">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6D86]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama siswa, NIS, mapel..."
              className="glass-input w-full pl-9 pr-4 py-2 rounded-full text-xs font-medium"
            />
          </div>
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="glass-input px-4 py-2 rounded-full text-xs font-bold"
          >
            <option value="">Semua Kelas</option>
            {data.kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
          <select
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value as '' | Semester)}
            className="glass-input px-4 py-2 rounded-full text-xs font-bold"
          >
            <option value="">Semua Semester</option>
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
          <select
            value={filterMapel}
            onChange={(e) => setFilterMapel(e.target.value)}
            className="glass-input px-4 py-2 rounded-full text-xs font-bold"
          >
            <option value="">Semua Mata Pelajaran</option>
            {mapelOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Kartu Mobile Responsif (tidak terpotong di layar HP) */}
        <div className="md:hidden space-y-3">
          {filtered.length > 0 ? (
            filtered.map((n) => {
              const siswa = getSiswaById(n.siswa_id);
              const kelas = getKelasById(siswa?.kelas_id);
              const akhir = Number(n.nilai_akhir ?? calcNilaiAkhir(n.tugas, n.uts, n.uas));
              const pred = getPredikat(akhir);
              return (
                <div
                  key={n.id}
                  className="p-4 rounded-2xl border space-y-3"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: 'var(--row-divider)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#23213D] leading-snug truncate">
                        {siswa ? siswa.nama : 'Siswa'}
                      </div>
                      <div className="text-[11px] text-[#6E6D86] mt-0.5">
                        {kelas ? `${kelas.nama_kelas} • ` : ''}
                        {n.mapel} • Sem {n.semester}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${getPredikatBadgeClass(
                        pred
                      )}`}
                    >
                      {pred}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-xl py-1.5 px-1 bg-white/55 border border-[var(--row-divider)]">
                      <div className="text-[9.5px] font-bold uppercase text-[#6E6D86]">Tugas</div>
                      <div className="text-xs font-extrabold tabular-nums text-[#23213D]">{n.tugas}</div>
                    </div>
                    <div className="rounded-xl py-1.5 px-1 bg-white/55 border border-[var(--row-divider)]">
                      <div className="text-[9.5px] font-bold uppercase text-[#6E6D86]">UTS</div>
                      <div className="text-xs font-extrabold tabular-nums text-[#23213D]">{n.uts}</div>
                    </div>
                    <div className="rounded-xl py-1.5 px-1 bg-white/55 border border-[var(--row-divider)]">
                      <div className="text-[9.5px] font-bold uppercase text-[#6E6D86]">UAS</div>
                      <div className="text-xs font-extrabold tabular-nums text-[#23213D]">{n.uas}</div>
                    </div>
                    <div className="rounded-xl py-1.5 px-1 bg-[#EFEAFF] border border-[var(--brand)]/20">
                      <div className="text-[9.5px] font-bold uppercase text-[#6D58C8]">Akhir</div>
                      <div className="text-xs font-extrabold tabular-nums text-[#6D58C8]">{akhir}</div>
                    </div>
                  </div>

                  <div className={`grid gap-2 ${editable ? 'grid-cols-3' : 'grid-cols-1'}`}>
                    <button
                      type="button"
                      onClick={() => openRapor(n.siswa_id, n.semester)}
                      className="py-2 rounded-xl bg-[#E6FAF2] text-[#059669] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Rapor
                    </button>
                    {editable && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(n)}
                          className="py-2 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(n)}
                          className="py-2 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <EmptyState title="Belum ada data nilai" />
          )}
        </div>

        {/* Tabel Desktop dengan Horizontal Scroll Mulus */}
        <div
          className="hidden md:block overflow-x-auto rounded-2xl border"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <table className="frosted-table w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="text-[11px] uppercase text-[#6E6D86]">
                <th className="py-3 px-4 font-bold">Siswa / Kelas</th>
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
            <tbody className="text-sm">
              {filtered.length > 0 ? (
                filtered.map((n) => {
                  const siswa = getSiswaById(n.siswa_id);
                  const kelas = getKelasById(siswa?.kelas_id);
                  const akhir = Number(n.nilai_akhir ?? calcNilaiAkhir(n.tugas, n.uts, n.uas));
                  const pred = getPredikat(akhir);
                  return (
                    <tr key={n.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#23213D]">
                          {siswa ? siswa.nama : 'Siswa'}
                        </div>
                        <div className="text-[11px] text-[#6E6D86]">
                          {kelas ? kelas.nama_kelas : '-'} • NIS {siswa?.nis ?? '-'}
                        </div>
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
                          onClick={() => openRapor(n.siswa_id, n.semester)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#E6FAF2] text-[#059669] text-xs font-bold hover:brightness-95 cursor-pointer"
                        >
                          Rapor
                        </button>
                        {editable && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(n)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold hover:brightness-95 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(n)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold hover:brightness-95 cursor-pointer"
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
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
            >
              {(editing ? scopedSiswa : activeSiswaOptions).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.nis})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Mata Pelajaran</label>
              <select
                disabled={editing !== null}
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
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
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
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
                className="glass-input w-full px-3 sm:px-4 py-2.5 rounded-2xl text-sm tabular-nums"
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
                className="glass-input w-full px-3 sm:px-4 py-2.5 rounded-2xl text-sm tabular-nums"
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
                className="glass-input w-full px-3 sm:px-4 py-2.5 rounded-2xl text-sm tabular-nums"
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
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
            </div>
          )}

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
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </Modal>

      <RaporModal
        siswaId={raporSiswaId}
        initialSemester={raporSemester}
        onClose={() => setRaporSiswaId(null)}
      />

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
