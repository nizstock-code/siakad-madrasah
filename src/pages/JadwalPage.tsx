import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Edit3, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { HARI_LIST, MAPEL_LIST } from '../lib/constants';
import { isJamOverlap } from '../lib/format';
import { jadwalSchema } from '../lib/validation';
import type { Hari, Jadwal } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function JadwalPage() {
  const { profile, canEdit, hasRole } = useAuth();
  const { data, getKelasById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('jadwal');
  const isOnlyGuru =
    hasRole('guru') &&
    !hasRole('admin') &&
    !hasRole('kepsek') &&
    !hasRole('waka_kurikulum') &&
    !hasRole('waka_kesiswaan') &&
    !hasRole('wali_kelas');

  const [filterHari, setFilterHari] = useState<'Semua' | Hari>('Semua');
  const [filterKelas, setFilterKelas] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Jadwal | null>(null);
  const [deleting, setDeleting] = useState<Jadwal | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    hari: 'Senin' as Hari,
    jam: '07.00 - 08.30',
    kelas_id: '',
    mapel: '',
    guru_nama: '',
    ruang: '',
  });

  const filtered = useMemo(() => {
    return data.jadwal.filter((j) => {
      if (
        isOnlyGuru &&
        profile?.mapel_ampu &&
        j.mapel.toLowerCase() !== profile.mapel_ampu.toLowerCase()
      ) {
        return false;
      }
      const matchH = filterHari === 'Semua' || j.hari === filterHari;
      const matchK = !filterKelas || String(j.kelas_id) === filterKelas;
      return matchH && matchK;
    });
  }, [data.jadwal, isOnlyGuru, profile, filterHari, filterKelas]);

  // Deteksi bentrok jadwal (kelas, guru, atau ruang pada hari & jam yang bertumpuk)
  const conflicts = useMemo(() => {
    if (!modalOpen || !form.hari || !form.jam || !form.kelas_id) return [];
    const targetKelasId = Number(form.kelas_id);
    const targetGuru = form.guru_nama.trim().toLowerCase();
    const targetRuang = form.ruang.trim().toLowerCase();

    const hits: string[] = [];
    data.jadwal.forEach((existing) => {
      if (editing && existing.id === editing.id) return;
      if (existing.hari !== form.hari) return;
      if (!isJamOverlap(existing.jam, form.jam)) return;

      const kName = getKelasById(existing.kelas_id)?.nama_kelas ?? `Kelas #${existing.kelas_id}`;
      if (existing.kelas_id === targetKelasId) {
        hits.push(`Bentrok kelas ${kName} (${existing.jam} • ${existing.mapel})`);
      }
      if (targetGuru && existing.guru_nama.trim().toLowerCase() === targetGuru) {
        hits.push(`Bentrok guru ${existing.guru_nama} sedang mengajar di ${kName} (${existing.jam})`);
      }
      if (targetRuang && existing.ruang.trim().toLowerCase() === targetRuang) {
        hits.push(`Bentrok ruang ${existing.ruang} dipakai ${kName} (${existing.jam})`);
      }
    });
    return hits;
  }, [modalOpen, form, data.jadwal, editing, getKelasById]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      hari: 'Senin',
      jam: '07.00 - 08.30',
      kelas_id: data.kelas[0] ? String(data.kelas[0].id) : '',
      mapel: MAPEL_LIST[0],
      guru_nama: data.guru[0]?.nama || '',
      ruang: '',
    });
    setModalOpen(true);
  };

  const openEdit = (j: Jadwal) => {
    setEditing(j);
    setForm({
      hari: j.hari,
      jam: j.jam,
      kelas_id: String(j.kelas_id),
      mapel: j.mapel,
      guru_nama: j.guru_nama,
      ruang: j.ruang || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (conflicts.length > 0) {
      showToast(`Tidak dapat menyimpan: ${conflicts[0]}`, 'error');
      return;
    }

    const parsed = jadwalSchema.safeParse({
      ...form,
      kelas_id: Number(form.kelas_id),
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali jadwal.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateRow('jadwal', editing.id, parsed.data);
        showToast('Jadwal berhasil diperbarui.');
      } else {
        await insertRow('jadwal', parsed.data);
        showToast('Jadwal berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('jadwal', deleting.id);
      showToast('Jadwal berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus jadwal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Jadwal Pelajaran</h1>
          <p className="text-sm text-[#6E6D86]">
            {isOnlyGuru && profile?.mapel_ampu
              ? `Jadwal mengajar mapel ${profile.mapel_ampu}.`
              : 'Jadwal KBM seluruh kelas dengan deteksi bentrok otomatis (kelas, guru, & ruang).'}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Jadwal
          </button>
        )}
      </div>

      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['Semua', ...HARI_LIST] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setFilterHari(h)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                  filterHari === h ? 'btn-brand' : 'glass-pill hover:brightness-95'
                }`}
              >
                {h}
              </button>
            ))}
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
        </div>

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((j) => {
              const kelas = getKelasById(j.kelas_id);
              return (
                <div
                  key={j.id}
                  className="p-4 rounded-[22px] border space-y-2"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: 'var(--row-divider)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EFEAFF] text-[#6D58C8]">
                      {j.hari}
                    </span>
                    <span className="text-xs font-bold text-[#6E6D86] tabular-nums">{j.jam}</span>
                  </div>
                  <h4 className="text-[15px] font-extrabold text-[#23213D]">{j.mapel}</h4>
                  <div className="text-xs text-[#6E6D86]">
                    Guru: <strong className="text-[#23213D]">{j.guru_nama}</strong>
                  </div>
                  <div
                    className="flex items-center justify-between text-[11px] pt-2 border-t text-[#6E6D86]"
                    style={{ borderColor: 'var(--row-divider)' }}
                  >
                    <span>
                      {kelas ? kelas.nama_kelas : '-'} • {j.ruang || '-'}
                    </span>
                    {editable && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(j)}
                          className="p-1.5 rounded-lg bg-[#E7F1FF] text-[#2563EB] hover:brightness-95 cursor-pointer"
                          aria-label="Edit jadwal"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(j)}
                          className="p-1.5 rounded-lg bg-[#FFEBE5] text-[#E05A40] hover:brightness-95 cursor-pointer"
                          aria-label="Hapus jadwal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title="Tidak ada jadwal pada filter ini" />
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {conflicts.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-600 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Terdeteksi Bentrok Jadwal!
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {conflicts.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Hari</label>
              <select
                value={form.hari}
                onChange={(e) => setForm({ ...form, hari: e.target.value as Hari })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              >
                {HARI_LIST.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Jam *</label>
              <input
                required
                placeholder="07.00 - 08.30"
                value={form.jam}
                onChange={(e) => setForm({ ...form, jam: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Kelas *</label>
              <select
                required
                value={form.kelas_id}
                onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              >
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Ruang</label>
              <input
                placeholder="R. 101"
                value={form.ruang}
                onChange={(e) => setForm({ ...form, ruang: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Mata Pelajaran *</label>
            <input
              required
              list="mapel-options"
              value={form.mapel}
              onChange={(e) => setForm({ ...form, mapel: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
            <datalist id="mapel-options">
              {MAPEL_LIST.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Guru Pengampu *</label>
            <input
              required
              list="guru-options"
              value={form.guru_nama}
              onChange={(e) => setForm({ ...form, guru_nama: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
            <datalist id="guru-options">
              {data.guru.map((g) => (
                <option key={g.id} value={g.nama} />
              ))}
            </datalist>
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
              disabled={saving || conflicts.length > 0}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Jadwal"
        message={`Hapus jadwal "${deleting?.mapel ?? ''}" (${deleting?.hari ?? ''} ${deleting?.jam ?? ''})?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
