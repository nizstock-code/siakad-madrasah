import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { HARI_LIST, MAPEL_LIST } from '../lib/constants';
import { jadwalSchema } from '../lib/validation';
import type { Hari, Jadwal } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function JadwalPage() {
  const { profile, canEdit } = useAuth();
  const { data, getKelasById, insertRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('jadwal');
  const [filterHari, setFilterHari] = useState<'Semua' | Hari>('Semua');
  const [filterKelas, setFilterKelas] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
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
        profile?.role === 'guru' &&
        profile.mapel_ampu &&
        j.mapel.toLowerCase() !== profile.mapel_ampu.toLowerCase()
      ) {
        return false;
      }
      const matchH = filterHari === 'Semua' || j.hari === filterHari;
      const matchK = !filterKelas || String(j.kelas_id) === filterKelas;
      return matchH && matchK;
    });
  }, [data.jadwal, profile, filterHari, filterKelas]);

  const openCreate = () => {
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
      await insertRow('jadwal', parsed.data);
      showToast('Jadwal berhasil ditambahkan.');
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
            {profile?.role === 'guru' && profile.mapel_ampu
              ? `Jadwal mengajar mapel ${profile.mapel_ampu}.`
              : 'Jadwal KBM seluruh kelas.'}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> Tambah Jadwal
          </button>
        )}
      </div>

      <div className="soft-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['Semua', ...HARI_LIST] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setFilterHari(h)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
                  filterHari === h
                    ? 'bg-[#846EDE] text-white shadow-sm'
                    : 'bg-[#F3F4FA] text-[#6E6D86] hover:bg-[#E7E9F5]'
                }`}
              >
                {h}
              </button>
            ))}
          </div>
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="px-4 py-2 rounded-full bg-[#F3F4FA] text-xs font-bold text-[#6E6D86] outline-none"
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
                  className="p-4 rounded-[22px] bg-[#F9F9FE] border border-[#EFEAFF] space-y-2"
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
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#ECEAF6] text-[#6E6D86]">
                    <span>
                      {kelas ? kelas.nama_kelas : '-'} • {j.ruang || '-'}
                    </span>
                    {editable && (
                      <button
                        type="button"
                        onClick={() => setDeleting(j)}
                        className="text-[#E05A40] font-bold hover:underline"
                      >
                        Hapus
                      </button>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Jadwal Pelajaran">
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Hari</label>
              <select
                value={form.hari}
                onChange={(e) => setForm({ ...form, hari: e.target.value as Hari })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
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
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm tabular-nums outline-none"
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
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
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
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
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
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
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
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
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
        title="Hapus Jadwal"
        message={`Hapus jadwal "${deleting?.mapel ?? ''}" (${deleting?.hari ?? ''} ${deleting?.jam ?? ''})?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
