import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Database,
  ImagePlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { requireSupabase, supabaseConfigInfo } from '../lib/supabase';
import { pengaturanSchema } from '../lib/validation';
import type { Semester } from '../types/database';
import { MadrasahLogo } from '../components/ui/MadrasahLogo';

const ALLOWED_LOGO_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

function extFromMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    case 'image/svg+xml':
      return 'svg';
    default:
      return 'png';
  }
}

export function PengaturanPage() {
  const { canEdit, isDemoMode } = useAuth();
  const { data, savePengaturan, refreshAll, isFetching } = useData();
  const { showToast } = useToast();

  const editable = canEdit('pengaturan');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    nama_madrasah: data.pengaturan.nama_madrasah,
    nsm: data.pengaturan.nsm || '',
    npsn: data.pengaturan.npsn || '',
    logo_url: data.pengaturan.logo_url || '',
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
      npsn: data.pengaturan.npsn || '',
      logo_url: data.pengaturan.logo_url || '',
      tahun_ajaran: data.pengaturan.tahun_ajaran,
      semester_aktif: data.pengaturan.semester_aktif,
      nama_kepala: data.pengaturan.nama_kepala,
      nip_kepala: data.pengaturan.nip_kepala || '',
      alamat: data.pengaturan.alamat || '',
    });
  }, [data.pengaturan]);

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      showToast('Format logo harus PNG, JPG, WebP, atau SVG.', 'error');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      showToast('Ukuran file logo maksimal 2 MB.', 'error');
      return;
    }

    setUploadingLogo(true);
    try {
      let nextLogoUrl = '';
      if (isDemoMode) {
        nextLogoUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca file logo.'));
          reader.readAsDataURL(file);
        });
      } else {
        const client = requireSupabase();
        const ext = extFromMime(file.type);
        const path = `logo/madrasah-logo.${ext}`;
        const { error: uploadError } = await client.storage
          .from('madrasah-assets')
          .upload(path, file, {
            cacheControl: '3600',
            upsert: true,
            contentType: file.type,
          });
        if (uploadError) throw uploadError;

        const { data: pubData } = client.storage.from('madrasah-assets').getPublicUrl(path);
        nextLogoUrl = `${pubData.publicUrl}?v=${Date.now()}`;
      }

      const nextForm = { ...form, logo_url: nextLogoUrl };
      setForm(nextForm);
      const parsed = pengaturanSchema.safeParse(nextForm);
      if (parsed.success) {
        await savePengaturan({ ...parsed.data, logo_url: nextLogoUrl });
      }
      showToast('Logo madrasah berhasil diunggah dan langsung diterapkan.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah logo madrasah.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setUploadingLogo(true);
    try {
      const nextForm = { ...form, logo_url: '' };
      setForm(nextForm);
      const parsed = pengaturanSchema.safeParse(nextForm);
      if (parsed.success) {
        await savePengaturan({ ...parsed.data, logo_url: '' });
      }
      showToast('Logo madrasah dikembalikan ke lambang default.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus logo.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = pengaturanSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali profil madrasah.', 'error');
      return;
    }

    setSaving(true);
    try {
      await savePengaturan({
        ...parsed.data,
        logo_url: parsed.data.logo_url ?? '',
      });
      showToast('Pengaturan madrasah berhasil disimpan ke database.');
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
    { name: 'kalender_pendidikan', count: data.kalender_pendidikan.length },
    { name: 'pengguna', count: data.pengguna.length },
    { name: 'pengaturan', count: 1 },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#23213D]">Pengaturan Sekolah Lengkap</h1>
        <p className="text-sm text-[#6E6D86]">
          Kelola logo resmi, identitas madrasah (tampil di Login, Header & Kop Rapor), dan pantau
          integrasi Supabase.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={(e) => void handleSubmit(e)} className="lg:col-span-7 glass-card p-5 sm:p-6 space-y-5">
          {/* Upload / Ganti Logo Madrasah */}
          <div
            className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center gap-4"
            style={{
              background: 'var(--surface-subtle)',
              borderColor: 'var(--row-divider)',
            }}
          >
            <MadrasahLogo
              logoUrl={form.logo_url}
              alt={`Logo ${form.nama_madrasah}`}
              sizeClass="w-20 h-20"
              roundedClass="rounded-2xl"
              variant="glass"
              className="mx-auto sm:mx-0"
            />
            <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
              <div className="text-sm font-extrabold text-[#23213D] flex items-center justify-center sm:justify-start gap-1.5">
                <ImagePlus className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                <span>Logo Resmi Madrasah</span>
              </div>
              <p className="text-[11.5px] text-[#6E6D86] leading-relaxed">
                Otomatis tampil di Halaman Login, Sidebar, Header HP, dan Kop Rapor. Format PNG,
                JPG, WebP, atau SVG (maks. 2 MB).
              </p>
              {editable && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void handleUploadLogo(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-brand px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingLogo ? 'Mengunggah...' : form.logo_url ? 'Ganti Logo' : 'Upload Logo'}
                  </button>
                  {form.logo_url && (
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => void handleRemoveLogo()}
                      className="px-3.5 py-2 rounded-full bg-[#FFEBE5] text-[#E05A40] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus Logo
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <h3 className="text-base font-extrabold text-[#23213D]">Identitas Madrasah</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Nama Madrasah *
              </label>
              <input
                required
                disabled={!editable}
                value={form.nama_madrasah}
                onChange={(e) => setForm({ ...form, nama_madrasah: e.target.value })}
                placeholder="MA Nurul Islam Tengaran"
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NSM</label>
              <input
                disabled={!editable}
                value={form.nsm}
                onChange={(e) => setForm({ ...form, nsm: e.target.value })}
                placeholder="131234040001"
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">NPSN</label>
              <input
                disabled={!editable}
                value={form.npsn}
                onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                placeholder="20364xxx"
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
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
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Semester Aktif</label>
              <select
                disabled={!editable}
                value={form.semester_aktif}
                onChange={(e) => setForm({ ...form, semester_aktif: e.target.value as Semester })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Nama Kepala Madrasah *
              </label>
              <input
                required
                disabled={!editable}
                value={form.nama_kepala}
                onChange={(e) => setForm({ ...form, nama_kepala: e.target.value })}
                placeholder="Dr. H. Muhammad Ridwan, M.Pd.I."
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                NIP Kepala Madrasah
              </label>
              <input
                disabled={!editable}
                value={form.nip_kepala}
                onChange={(e) => setForm({ ...form, nip_kepala: e.target.value })}
                placeholder="19750812 200501 1 003"
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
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
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
            />
          </div>

          {editable && (
            <button
              type="submit"
              disabled={saving}
              className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Madrasah'}
            </button>
          )}
        </form>

        <div className="lg:col-span-5 space-y-5">
          {/* Live Preview Kop Rapor */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#23213D]">Pratinjau Kop Rapor</h3>
            <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-inner">
              <div className="flex items-center gap-3 pb-2.5 border-b-[3px] border-double border-slate-800">
                <MadrasahLogo
                  logoUrl={form.logo_url}
                  alt="Preview Logo Kop"
                  sizeClass="w-12 h-12"
                  roundedClass="rounded-lg"
                  variant="plain"
                />
                <div className="flex-1 text-center min-w-0">
                  <div className="text-[9px] font-bold tracking-wider uppercase text-slate-600">
                    Kementerian Agama Republik Indonesia
                  </div>
                  <div className="text-sm font-extrabold uppercase leading-tight text-slate-900 truncate">
                    {form.nama_madrasah || 'MA Nurul Islam Tengaran'}
                  </div>
                  <div className="text-[9.5px] font-mono text-slate-600 mt-0.5">
                    NSM: {form.nsm || '-'} | NPSN: {form.npsn || '-'}
                  </div>
                  <div className="text-[8.5px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">
                    {form.alamat || 'Alamat madrasah'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#23213D] flex items-center gap-2">
                <Database className="w-4 h-4 text-[#846EDE]" /> Status Supabase
              </h3>
              <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-[#E6FAF2] text-[#059669] flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {supabaseConfigInfo.configured ? 'Terhubung' : 'Mode Demo'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-2xl bg-[#F9F9FE]">
                <div className="text-[#6E6D86] font-semibold">Project URL (.env.local)</div>
                <div className="font-mono text-[#23213D] break-all mt-0.5">
                  {supabaseConfigInfo.url || 'Belum dikonfigurasi (localStorage demo)'}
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
                Logo disimpan aman pada bucket Supabase Storage{' '}
                <code className="font-mono">madrasah-assets</code> (tulis khusus Admin/TU).
              </p>
            </div>
          </div>

          <div className="glass-card p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#23213D]">Ringkasan 12 Tabel</h3>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={isFetching}
                className="text-xs font-bold text-[#6D58C8] flex items-center gap-1 hover:underline cursor-pointer"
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
                  <span className="font-mono text-[#6E6D86] truncate">{t.name}</span>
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
