import { useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { MAPEL_LIST } from '../lib/constants';
import { csvCell, formatTanggalIndo, getHariFromISO } from '../lib/format';
import { jurnalSchema } from '../lib/validation';
import type { Jadwal, JurnalMengajar, StatusJurnalGuru } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

const STATUS_GURU_OPTIONS: StatusJurnalGuru[] = [
  'Hadir',
  'Izin',
  'Sakit',
  'Tugas Luar',
  'Digantikan',
];

export function JurnalPage() {
  const { profile, canEdit, hasRole } = useAuth();
  const { data, todayISO, getKelasById, insertRow, updateRow, deleteRow } = useData();
  const { showToast } = useToast();

  const editable = canEdit('jurnal');
  const isSupervisor =
    hasRole('admin') || hasRole('kepsek') || hasRole('waka_kurikulum');

  const [filterTanggal, setFilterTanggal] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JurnalMengajar | null>(null);
  const [deleting, setDeleting] = useState<JurnalMengajar | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: todayISO,
    jadwal_id: '' as string,
    guru_id: '' as string,
    guru_nama: '',
    kelas_id: '',
    mapel: MAPEL_LIST[0] as string,
    jam_ke: '07.00 - 08.30',
    materi: '',
    catatan: '',
    status_guru: 'Hadir' as StatusJurnalGuru,
    siswa_tidak_hadir: '',
  });

  const todayHari = useMemo(() => getHariFromISO(todayISO), [todayISO]);

  // Jadwal hari ini yang relevan bagi user (supervisor lihat semua; guru/rangkap bisa lihat miliknya)
  const jadwalHariIni = useMemo(() => {
    const list = todayHari
      ? data.jadwal.filter((j) => j.hari === todayHari)
      : data.jadwal;
    if (isSupervisor) return list;
    return list.filter((j) => {
      if (profile?.mapel_ampu && j.mapel.toLowerCase() === profile.mapel_ampu.toLowerCase()) {
        return true;
      }
      if (profile?.nama && j.guru_nama.toLowerCase().includes(profile.nama.split(' ')[0].toLowerCase())) {
        return true;
      }
      return !profile?.mapel_ampu;
    });
  }, [data.jadwal, todayHari, isSupervisor, profile]);

  const jurnalByJadwalToday = useMemo(() => {
    const map = new Map<number, JurnalMengajar>();
    data.jurnal_mengajar.forEach((jm) => {
      if (String(jm.tanggal).slice(0, 10) === todayISO && jm.jadwal_id) {
        map.set(jm.jadwal_id, jm);
      }
    });
    return map;
  }, [data.jurnal_mengajar, todayISO]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.jurnal_mengajar.filter((jm) => {
      if (filterTanggal && String(jm.tanggal).slice(0, 10) !== filterTanggal) return false;
      if (filterKelas && String(jm.kelas_id) !== filterKelas) return false;
      if (q) {
        const kelasName = getKelasById(jm.kelas_id)?.nama_kelas.toLowerCase() ?? '';
        const match =
          jm.materi.toLowerCase().includes(q) ||
          jm.mapel.toLowerCase().includes(q) ||
          jm.guru_nama.toLowerCase().includes(q) ||
          kelasName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [data.jurnal_mengajar, filterTanggal, filterKelas, search, getKelasById]);

  const suggestAbsentStudents = (kelasId: number, dateISO: string) => {
    const recs = data.absensi.filter(
      (a) =>
        a.kelas_id === kelasId &&
        String(a.tanggal).slice(0, 10) === dateISO &&
        a.status !== 'Hadir'
    );
    if (recs.length === 0) return '';
    return recs
      .map((r) => {
        const s = data.siswa.find((item) => item.id === r.siswa_id);
        return s ? `${s.nama} (${r.status})` : null;
      })
      .filter(Boolean)
      .join(', ');
  };

  const openFromJadwal = (j: Jadwal) => {
    const existing = jurnalByJadwalToday.get(j.id);
    if (existing) {
      openEdit(existing);
      return;
    }
    const matchedGuru = data.guru.find(
      (g) => g.nama.toLowerCase().trim() === j.guru_nama.toLowerCase().trim()
    );
    setEditing(null);
    setForm({
      tanggal: todayISO,
      jadwal_id: String(j.id),
      guru_id: matchedGuru ? String(matchedGuru.id) : profile?.guru_id ? String(profile.guru_id) : '',
      guru_nama: j.guru_nama || profile?.nama || '',
      kelas_id: String(j.kelas_id),
      mapel: j.mapel,
      jam_ke: j.jam,
      materi: '',
      catatan: '',
      status_guru: 'Hadir',
      siswa_tidak_hadir: suggestAbsentStudents(j.kelas_id, todayISO),
    });
    setModalOpen(true);
  };

  const openCreate = () => {
    const defaultKelasId = data.kelas[0]?.id ?? '';
    setEditing(null);
    setForm({
      tanggal: todayISO,
      jadwal_id: '',
      guru_id: profile?.guru_id ? String(profile.guru_id) : '',
      guru_nama: profile?.nama || data.guru[0]?.nama || '',
      kelas_id: defaultKelasId ? String(defaultKelasId) : '',
      mapel: profile?.mapel_ampu || MAPEL_LIST[0],
      jam_ke: '07.00 - 08.30',
      materi: '',
      catatan: '',
      status_guru: 'Hadir',
      siswa_tidak_hadir: defaultKelasId ? suggestAbsentStudents(Number(defaultKelasId), todayISO) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (jm: JurnalMengajar) => {
    setEditing(jm);
    setForm({
      tanggal: String(jm.tanggal).slice(0, 10),
      jadwal_id: jm.jadwal_id ? String(jm.jadwal_id) : '',
      guru_id: jm.guru_id ? String(jm.guru_id) : '',
      guru_nama: jm.guru_nama,
      kelas_id: String(jm.kelas_id),
      mapel: jm.mapel,
      jam_ke: jm.jam_ke,
      materi: jm.materi,
      catatan: jm.catatan || '',
      status_guru: jm.status_guru,
      siswa_tidak_hadir: jm.siswa_tidak_hadir || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = jurnalSchema.safeParse({
      tanggal: form.tanggal,
      jadwal_id: form.jadwal_id ? Number(form.jadwal_id) : null,
      guru_id: form.guru_id ? Number(form.guru_id) : null,
      guru_nama: form.guru_nama,
      kelas_id: Number(form.kelas_id),
      mapel: form.mapel,
      jam_ke: form.jam_ke,
      materi: form.materi,
      catatan: form.catatan,
      status_guru: form.status_guru,
      siswa_tidak_hadir: form.siswa_tidak_hadir,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali isian jurnal.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateRow('jurnal_mengajar', editing.id, parsed.data);
        showToast('Jurnal mengajar berhasil diperbarui.');
      } else {
        await insertRow('jurnal_mengajar', parsed.data);
        showToast('Jurnal mengajar kelas berhasil disimpan!');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan jurnal mengajar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await deleteRow('jurnal_mengajar', deleting.id);
      showToast('Jurnal mengajar berhasil dihapus.');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus jurnal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = [
      'Tanggal',
      'Jam',
      'Kelas',
      'Mapel',
      'Guru',
      'Status Guru',
      'Materi',
      'Siswa Tidak Hadir',
      'Catatan',
    ].join(',');
    const rows = filtered.map((jm) =>
      [
        csvCell(jm.tanggal),
        csvCell(jm.jam_ke),
        csvCell(getKelasById(jm.kelas_id)?.nama_kelas ?? '-'),
        csvCell(jm.mapel),
        csvCell(jm.guru_nama),
        csvCell(jm.status_guru),
        csvCell(jm.materi),
        csvCell(jm.siswa_tidak_hadir),
        csvCell(jm.catatan),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Jurnal_Mengajar_${todayISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Ekspor CSV jurnal mengajar berhasil diunduh.');
  };

  const statusBadge = (st: StatusJurnalGuru) => {
    switch (st) {
      case 'Hadir':
        return 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/25';
      case 'Tugas Luar':
        return 'bg-sky-500/15 text-sky-600 border border-sky-500/25';
      case 'Sakit':
        return 'bg-violet-500/15 text-violet-600 border border-violet-500/25';
      case 'Izin':
        return 'bg-amber-500/15 text-amber-600 border border-amber-500/25';
      default:
        return 'bg-rose-500/15 text-rose-600 border border-rose-500/25';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Jurnal Mengajar Kelas</h1>
          <p className="text-sm text-[#6E6D86]">
            {editable
              ? 'Catat materi ajar, kehadiran guru, dan siswa tidak hadir setiap sesi KBM.'
              : 'Monitoring keterisian jurnal mengajar seluruh kelas (Read-Only).'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" style={{ color: 'var(--brand)' }} /> Ekspor CSV
          </button>
          {editable && (
            <button
              type="button"
              onClick={openCreate}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Isi Jurnal Baru
            </button>
          )}
        </div>
      </div>

      {/* Panel Cepat: Jadwal Hari Ini & Status Keterisian */}
      {jadwalHariIni.length > 0 && (
        <div className="glass-card p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold flex items-center gap-2 text-[#23213D]">
                <BookOpen className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                Jadwal Mengajar {todayHari ? `Hari ${todayHari}` : 'Aktif'} ({formatTanggalIndo(todayISO)})
              </h2>
              <p className="text-xs text-[#6E6D86]">
                Klik tombol aksi cepat untuk mengisi jurnal otomatis sesuai kelas, mapel, dan jam pelajaran.
              </p>
            </div>
            <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
              {jadwalHariIni.filter((j) => jurnalByJadwalToday.has(j.id)).length} / {jadwalHariIni.length} Terisi
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {jadwalHariIni.map((j) => {
              const kelas = getKelasById(j.kelas_id);
              const done = jurnalByJadwalToday.has(j.id);
              return (
                <div
                  key={j.id}
                  className="p-4 rounded-2xl border flex flex-col justify-between gap-3"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: done ? 'rgba(16,185,129,0.35)' : 'var(--row-divider)',
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold tabular-nums text-[#6E6D86]">
                        {j.hari} • {j.jam}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          done
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : 'bg-amber-500/15 text-amber-600'
                        }`}
                      >
                        {done ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {done ? 'Selesai' : 'Belum Diisi'}
                      </span>
                    </div>
                    <div className="font-extrabold text-sm text-[#23213D]">{j.mapel}</div>
                    <div className="text-xs text-[#6E6D86]">
                      {kelas?.nama_kelas ?? '-'} • {j.guru_nama}
                    </div>
                  </div>
                  {editable && (
                    <button
                      type="button"
                      onClick={() => openFromJadwal(j)}
                      className={`w-full py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        done ? 'glass-pill hover:brightness-95' : 'btn-brand'
                      }`}
                    >
                      {done ? 'Lihat / Edit Jurnal' : 'Isi Jurnal Kelas'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Riwayat & Filter Jurnal */}
      <div className="glass-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6E6D86] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari materi, mapel, guru, kelas..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input w-full pl-10 pr-4 py-2.5 rounded-full text-sm"
            />
          </div>
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="glass-input px-4 py-2.5 rounded-full text-sm font-medium"
          >
            <option value="">Semua Kelas</option>
            {data.kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={filterTanggal}
            onChange={(e) => setFilterTanggal(e.target.value)}
            className="glass-input px-4 py-2.5 rounded-full text-sm tabular-nums"
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
          <table className="frosted-table w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#6E6D86]">
                <th className="py-3 px-4 font-bold">Tanggal & Jam</th>
                <th className="py-3 px-4 font-bold">Kelas / Mapel</th>
                <th className="py-3 px-4 font-bold">Guru</th>
                <th className="py-3 px-4 font-bold">Materi Pokok</th>
                <th className="py-3 px-4 font-bold">Status</th>
                {editable && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="text-sm">
              {filtered.length > 0 ? (
                filtered.map((jm) => {
                  const kelas = getKelasById(jm.kelas_id);
                  return (
                    <tr key={jm.id}>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-bold text-[#23213D] tabular-nums">
                          {formatTanggalIndo(jm.tanggal)}
                        </div>
                        <div className="text-[11px] text-[#6E6D86] tabular-nums">{jm.jam_ke}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#23213D]">{jm.mapel}</div>
                        <div className="text-[11px] text-[#6E6D86]">{kelas?.nama_kelas ?? '-'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#23213D] font-semibold">
                        {jm.guru_nama}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-bold text-[#23213D] max-w-xs">{jm.materi}</div>
                        {jm.siswa_tidak_hadir && (
                          <div className="text-[11px] text-[#E05A40] mt-0.5">
                            Absen: {jm.siswa_tidak_hadir}
                          </div>
                        )}
                        {jm.catatan && (
                          <div className="text-[11px] text-[#6E6D86] mt-0.5">{jm.catatan}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${statusBadge(
                            jm.status_guru
                          )}`}
                        >
                          {jm.status_guru}
                        </span>
                      </td>
                      {editable && (
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => openEdit(jm)}
                            className="p-2 rounded-xl bg-[#E7F1FF] text-[#2563EB] hover:brightness-95 cursor-pointer"
                            aria-label="Edit jurnal"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(jm)}
                            className="p-2 rounded-xl bg-[#FFEBE5] text-[#E05A40] hover:brightness-95 cursor-pointer"
                            aria-label="Hapus jurnal"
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
                  <td colSpan={editable ? 6 : 5}>
                    <EmptyState
                      title="Belum ada jurnal mengajar"
                      description="Klik tombol Isi Jurnal Kelas pada jadwal hari ini untuk mulai mencatat."
                    />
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
        title={editing ? 'Edit Jurnal Mengajar' : 'Isi Jurnal Mengajar Kelas'}
        subtitle="Catat materi pembelajaran, status kehadiran guru, dan siswa berhalangan."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Tanggal *</label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Jam Ke / Waktu *</label>
              <input
                required
                placeholder="07.00 - 08.30"
                value={form.jam_ke}
                onChange={(e) => setForm({ ...form, jam_ke: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Kelas *</label>
              <select
                required
                value={form.kelas_id}
                onChange={(e) => {
                  const kid = e.target.value;
                  setForm({
                    ...form,
                    kelas_id: kid,
                    siswa_tidak_hadir:
                      form.siswa_tidak_hadir ||
                      (kid ? suggestAbsentStudents(Number(kid), form.tanggal) : ''),
                  });
                }}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              >
                <option value="">Pilih Kelas</option>
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Mata Pelajaran *</label>
              <input
                required
                list="jurnal-mapel-list"
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
              <datalist id="jurnal-mapel-list">
                {MAPEL_LIST.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Guru Pengampu *</label>
              <input
                required
                list="jurnal-guru-list"
                value={form.guru_nama}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = data.guru.find(
                    (g) => g.nama.toLowerCase().trim() === val.toLowerCase().trim()
                  );
                  setForm({ ...form, guru_nama: val, guru_id: match ? String(match.id) : '' });
                }}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
              <datalist id="jurnal-guru-list">
                {data.guru.map((g) => (
                  <option key={g.id} value={g.nama} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Status Guru</label>
              <select
                value={form.status_guru}
                onChange={(e) =>
                  setForm({ ...form, status_guru: e.target.value as StatusJurnalGuru })
                }
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              >
                {STATUS_GURU_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Materi Pokok / KD *</label>
            <textarea
              required
              rows={2}
              placeholder="Tuliskan materi yang diajarkan..."
              value={form.materi}
              onChange={(e) => setForm({ ...form, materi: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">
              Siswa Tidak Hadir (terisi otomatis dari absensi harian)
            </label>
            <input
              placeholder="Contoh: Ahmad (Sakit), Budi (Izin)"
              value={form.siswa_tidak_hadir}
              onChange={(e) => setForm({ ...form, siswa_tidak_hadir: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Catatan KBM</label>
            <input
              placeholder="Kondisi kelas, tugas rumah, tindak lanjut..."
              value={form.catatan}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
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
              {saving ? 'Menyimpan...' : 'Simpan Jurnal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Jurnal Mengajar"
        message={`Yakin ingin menghapus jurnal "${deleting?.mapel ?? ''}" tanggal ${formatTanggalIndo(deleting?.tanggal)}?`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
