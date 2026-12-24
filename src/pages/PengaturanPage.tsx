import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { supabaseConfigInfo } from '../lib/supabase';
import { pengaturanSchema } from '../lib/validation';
import type { Semester } from '../types/database';

export function PengaturanPage() {
  const { canEdit } = useAuth();
  const { data, savePengaturan, refreshAll, isFetching } = useData();
  const { showToast } = useToast();

  const editable = canEdit('pengaturan');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama_madrasah: data.pengaturan.nama_madrasah,
    nsm: data.pengaturan.nsm || '',
    tahun_ajaran: data.pengaturan.tahun_ajaran,
    semester_aktif: data.pengaturan.semester_aktif as Semester,
    nama_kepala: data.pengaturan.nama_kepala,
    nip_kepala: data.pengaturan.nip_kepala || '',
    alamat: data.pengaturan.alamat || '',
  });

  useEffect(() => {
    setForm({
      nama_madrasah: data.pengaturan.nama_madrasah,
      nsm: data.pengaturan.nsm || '',
      tahun_ajaran: data.pengaturan.tahun_ajaran,
      semester_aktif: data.pengaturan.semester_aktif,
      nama_kepala: data.pengaturan.nama_kepala,
      nip_kepala: data.pengaturan.nip_kepala || '',
      alamat: data.pengaturan.alamat || '',
    });
  }, [data.pengaturan]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = pengaturanSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali profil madrasah.', 'error');
      return;
    }

    setSaving(true);
    try {
      await savePengaturan(parsed.data);
      showToast('Profil madrasah berhasil disimpan ke Supabase.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const tableCounts = [
    { name: 'kelas', count: data.kelas.length },
    { name: 'siswa', count: data.siswa.length },
    { name: 'guru', count: data.guru.length },
    { name: 'jadwal', count: data.jadwal.length },
    { name: 'absensi', count: data.absensi.length },
    { name: 'jurnal_mengajar', count: data.jurnal_mengajar.length },
    { name: 'absensi_guru', count: data.absensi_guru.length },
    { name: 'nilai', count: data.nilai.length },
    { name: 'kesiswaan', count: data.kesiswaan.length },
    { name: 'pengumuman', count: data.pengumuman.length },
    { name: 'pengguna', count: data.pengguna.length },
    { name: 'pengaturan', count: 1 },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#23213D]">Pengaturan & Integrasi Supabase</h1>
        <p className="text-sm text-[#6E6D86]">
          Kelola profil madrasah dan pantau status koneksi 12 tabel Supabase.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={(e) => void handleSubmit(e)} className="lg:col-span-7 soft-card p-6 space-y-4">
          <h3 className="text-base font-extrabold text-[#23213D]">Profil Madrasah</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Nama Madrasah *</label>
              <input
                required
                disabled={!editable}
                value={form.nama_madrasah}
                onChange={(e) => setForm({ ...form, nama_madrasah: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NSM</label>
              <input
                disabled={!editable}
                value={form.nsm}
                onChange={(e) => setForm({ ...form, nsm: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none disabled:opacity-70"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Tahun Ajaran (YYYY/YYYY) *
              </label>
              <input
                required
                disabled={!editable}
                placeholder="2026/2027"
                value={form.tahun_ajaran}
                onChange={(e) => setForm({ ...form, tahun_ajaran: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Semester Aktif</label>
              <select
                disabled={!editable}
                value={form.semester_aktif}
                onChange={(e) => setForm({ ...form, semester_aktif: e.target.value as Semester })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Kepala Madrasah *
              </label>
              <input
                required
                disabled={!editable}
                value={form.nama_kepala}
                onChange={(e) => setForm({ ...form, nama_kepala: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NIP Kepala</label>
              <input
                disabled={!editable}
                value={form.nip_kepala}
                onChange={(e) => setForm({ ...form, nip_kepala: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none disabled:opacity-70"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Alamat Madrasah</label>
            <textarea
              rows={2}
              disabled={!editable}
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none disabled:opacity-70"
            />
          </div>

          {editable && (
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          )}
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className="soft-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#23213D] flex items-center gap-2">
                <Database className="w-4 h-4 text-[#846EDE]" /> Status Supabase
              </h3>
              <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-[#E6FAF2] text-[#059669] flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {supabaseConfigInfo.configured ? 'Terhubung' : 'Belum Diisi'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-2xl bg-[#F9F9FE]">
                <div className="text-[#6E6D86] font-semibold">Project URL (.env.local)</div>
                <div className="font-mono text-[#23213D] break-all mt-0.5">
                  {supabaseConfigInfo.url || 'Belum dikonfigurasi'}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#F9F9FE]">
                <div className="text-[#6E6D86] font-semibold">Jenis Kunci Klien</div>
                <div className="font-bold text-[#23213D] mt-0.5">{supabaseConfigInfo.keyMode}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#EFEAFF]/70 text-[11px] text-[#6D58C8] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Kredensial Supabase dikonfigurasi melalui variabel lingkungan{' '}
                <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> (bukan disimpan di
                localStorage).
              </p>
            </div>
          </div>

          <div className="soft-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#23213D]">Ringkasan 10 Tabel</h3>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={isFetching}
                className="text-xs font-bold text-[#6D58C8] flex items-center gap-1 hover:underline"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Muat
                Ulang
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {tableCounts.map((t) => (
                <div
                  key={t.name}
                  className="px-3 py-2 rounded-xl bg-[#F9F9FE] flex items-center justify-between text-xs"
                >
                  <span className="font-mono text-[#6E6D86]">{t.name}</span>
                  <span className="font-extrabold text-[#23213D] tabular-nums">{t.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
