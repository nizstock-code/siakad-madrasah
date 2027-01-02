import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Database,
  Globe,
  ImagePlus,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_PENGATURAN } from '../lib/constants';
import { requireSupabase, supabaseConfigInfo } from '../lib/supabase';
import { pengaturanSchema } from '../lib/validation';
import type { Semester, ThemeId } from '../types/database';
import { MadrasahLogo } from '../components/ui/MadrasahLogo';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

type AssetSlot = 'logo_login' | 'logo_utama' | 'favicon';
type SettingsTab = 'identitas' | 'branding';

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

function fileToDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function AssetPreviewBox({
  src,
  alt,
  slot,
}: {
  src: string;
  alt: string;
  slot: AssetSlot;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmed = (src || '').trim();
  const isWide = slot === 'logo_login';
  const sizeClass = isWide
    ? 'w-full max-w-[240px] h-16'
    : slot === 'favicon'
      ? 'w-14 h-14'
      : 'w-20 h-20';

  if (slot === 'logo_utama') {
    return (
      <MadrasahLogo
        logoUrl={trimmed}
        alt={alt}
        sizeClass={sizeClass}
        roundedClass="rounded-2xl"
        variant="glass"
        className="mx-auto sm:mx-0"
      />
    );
  }

  if (!trimmed || failed) {
    return (
      <div
        className={`${sizeClass} rounded-2xl border border-dashed flex items-center justify-center shrink-0 mx-auto sm:mx-0`}
        style={{
          background: 'var(--surface-strong)',
          borderColor: 'var(--surface-border)',
          color: 'var(--ink-soft)',
        }}
      >
        <ImagePlus className="w-6 h-6" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-2xl border shadow-sm ${
        isWide ? 'px-3 py-1' : 'p-1.5 bg-white/95 border-black/10'
      } flex items-center justify-center shrink-0 overflow-hidden mx-auto sm:mx-0`}
      style={
        isWide
          ? {
              background: 'var(--surface-strong)',
              borderColor: 'var(--surface-border)',
            }
          : undefined
      }
    >
      <img
        src={trimmed}
        alt={alt}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function PengaturanPage() {
  const { canEdit, hasRole, effectiveRole, isDemoMode } = useAuth();
  const { data, savePengaturan, refreshAll, isFetching } = useData();
  const { themes, applyBranding } = useTheme();
  const { showToast } = useToast();

  const editable = canEdit('pengaturan');
  const isAdminOnly = hasRole('admin') && effectiveRole === 'admin';

  const [activeTab, setActiveTab] = useState<SettingsTab>('identitas');
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<AssetSlot | null>(null);

  const logoUtamaInputRef = useRef<HTMLInputElement>(null);
  const logoLoginInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const buildFormFromData = () => {
    const p = data.pengaturan;
    const logoUtama = p.logo_utama_url || p.logo_url || '';
    return {
      nama_madrasah: p.nama_madrasah || DEFAULT_PENGATURAN.nama_madrasah,
      nsm: p.nsm || '',
      npsn: p.npsn || '',
      logo_url: logoUtama,
      logo_utama_url: logoUtama,
      logo_login_url: p.logo_login_url || DEFAULT_PENGATURAN.logo_login_url,
      favicon_url: p.favicon_url || DEFAULT_PENGATURAN.favicon_url,
      tema_default: (p.tema_default || DEFAULT_PENGATURAN.tema_default) as ThemeId,
      izinkan_ganti_tema:
        typeof p.izinkan_ganti_tema === 'boolean'
          ? p.izinkan_ganti_tema
          : DEFAULT_PENGATURAN.izinkan_ganti_tema,
      app_title: p.app_title || DEFAULT_PENGATURAN.app_title,
      app_header_name: p.app_header_name || DEFAULT_PENGATURAN.app_header_name,
      login_subtitle: p.login_subtitle || DEFAULT_PENGATURAN.login_subtitle,
      login_watermark: p.login_watermark || DEFAULT_PENGATURAN.login_watermark,
      tahun_ajaran: p.tahun_ajaran || DEFAULT_PENGATURAN.tahun_ajaran,
      semester_aktif: (p.semester_aktif || DEFAULT_PENGATURAN.semester_aktif) as Semester,
      nama_kepala: p.nama_kepala || DEFAULT_PENGATURAN.nama_kepala,
      nip_kepala: p.nip_kepala || '',
      alamat: p.alamat || '',
    };
  };

  const [form, setForm] = useState(buildFormFromData);

  useEffect(() => {
    setForm(buildFormFromData());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.pengaturan]);

  // Cegah akses tab Tampilan & Branding jika role bukan admin
  useEffect(() => {
    if (!isAdminOnly && activeTab === 'branding') {
      setActiveTab('identitas');
    }
  }, [isAdminOnly, activeTab]);

  const uploadAssetFile = async (file: File, slot: AssetSlot): Promise<string> => {
    if (isDemoMode) {
      return fileToDataUrl(file);
    }

    try {
      const client = requireSupabase();
      const ext = extFromMime(file.type);
      const path =
        slot === 'logo_utama'
          ? `logo/madrasah-logo.${ext}`
          : slot === 'logo_login'
            ? `branding/logo-login.${ext}`
            : `branding/favicon.${ext}`;

      const { error: uploadError } = await client.storage
        .from('madrasah-assets')
        .upload(path, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;
      const { data: pubData } = client.storage.from('madrasah-assets').getPublicUrl(path);
      return `${pubData.publicUrl}?v=${Date.now()}`;
    } catch {
      // Fallback otomatis ke base64 data URL jika bucket belum tersedia / policy storage menolak
      return fileToDataUrl(file);
    }
  };

  const handleUploadAsset = async (
    e: ChangeEvent<HTMLInputElement>,
    slot: AssetSlot
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      showToast('Format gambar harus PNG, JPG, WebP, atau SVG.', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showToast('Ukuran file gambar maksimal 2 MB.', 'error');
      return;
    }

    setUploadingSlot(slot);
    try {
      const nextUrl = await uploadAssetFile(file, slot);
      const nextForm =
        slot === 'logo_utama'
          ? { ...form, logo_url: nextUrl, logo_utama_url: nextUrl }
          : slot === 'logo_login'
            ? { ...form, logo_login_url: nextUrl }
            : { ...form, favicon_url: nextUrl };

      setForm(nextForm);
      applyBranding({
        logo_url: nextForm.logo_utama_url,
        logo_utama_url: nextForm.logo_utama_url,
        logo_login_url: nextForm.logo_login_url,
        favicon_url: nextForm.favicon_url,
      });

      const parsed = pengaturanSchema.safeParse(nextForm);
      if (parsed.success) {
        await savePengaturan({
          ...parsed.data,
          logo_url: parsed.data.logo_utama_url ?? '',
          logo_utama_url: parsed.data.logo_utama_url ?? '',
          logo_login_url: parsed.data.logo_login_url || DEFAULT_PENGATURAN.logo_login_url,
          favicon_url: parsed.data.favicon_url || DEFAULT_PENGATURAN.favicon_url,
        });
      }

      const labelMap: Record<AssetSlot, string> = {
        logo_login: 'Logo Halaman Login',
        logo_utama: 'Logo Utama Madrasah',
        favicon: 'Favicon',
      };
      showToast(`${labelMap[slot]} berhasil diunggah dan langsung diterapkan.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah aset gambar.', 'error');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleResetAsset = async (slot: AssetSlot) => {
    setUploadingSlot(slot);
    try {
      const nextForm =
        slot === 'logo_utama'
          ? { ...form, logo_url: '', logo_utama_url: '' }
          : slot === 'logo_login'
            ? { ...form, logo_login_url: DEFAULT_PENGATURAN.logo_login_url }
            : { ...form, favicon_url: DEFAULT_PENGATURAN.favicon_url };

      setForm(nextForm);
      const parsed = pengaturanSchema.safeParse(nextForm);
      if (parsed.success) {
        await savePengaturan({
          ...parsed.data,
          logo_url: parsed.data.logo_utama_url ?? '',
          logo_utama_url: parsed.data.logo_utama_url ?? '',
          logo_login_url: parsed.data.logo_login_url || DEFAULT_PENGATURAN.logo_login_url,
          favicon_url: parsed.data.favicon_url || DEFAULT_PENGATURAN.favicon_url,
        });
      }

      const labelMap: Record<AssetSlot, string> = {
        logo_login: 'Logo Halaman Login dikembalikan ke default (/logo-manista.png).',
        logo_utama: 'Logo Utama Madrasah dikembalikan ke lambang default.',
        favicon: 'Favicon dikembalikan ke default (/favicon.png).',
      };
      showToast(labelMap[slot], 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mereset aset.', 'error');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editable) return;

    const parsed = pengaturanSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data pengaturan.', 'error');
      return;
    }

    setSaving(true);
    try {
      const logoUtama = parsed.data.logo_utama_url ?? parsed.data.logo_url ?? '';
      await savePengaturan({
        ...parsed.data,
        logo_url: logoUtama,
        logo_utama_url: logoUtama,
        logo_login_url: parsed.data.logo_login_url || DEFAULT_PENGATURAN.logo_login_url,
        favicon_url: parsed.data.favicon_url || DEFAULT_PENGATURAN.favicon_url,
      });
      showToast(
        activeTab === 'branding'
          ? 'Tampilan & Branding berhasil disimpan dan langsung aktif.'
          : 'Pengaturan madrasah berhasil disimpan ke database.'
      );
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            Pengaturan Madrasah
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Kelola identitas resmi, kop rapor, koneksi Supabase, serta tampilan dan branding portal.
          </p>
        </div>

        {/* Tab Navigasi Pengaturan */}
        <div
          role="tablist"
          aria-label="Bagian Pengaturan"
          className="inline-flex p-1 rounded-2xl border self-start"
          style={{
            background: 'var(--surface-subtle)',
            borderColor: 'var(--surface-border)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'identitas'}
            onClick={() => setActiveTab('identitas')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
              activeTab === 'identitas' ? 'shadow-sm' : 'opacity-75 hover:opacity-100'
            }`}
            style={{
              background: activeTab === 'identitas' ? 'var(--surface-strong)' : 'transparent',
              color: activeTab === 'identitas' ? 'var(--brand)' : 'var(--ink)',
            }}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Identitas &amp; Sistem</span>
          </button>

          {isAdminOnly && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'branding'}
              onClick={() => setActiveTab('branding')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                activeTab === 'branding' ? 'shadow-sm' : 'opacity-75 hover:opacity-100'
              }`}
              style={{
                background: activeTab === 'branding' ? 'var(--surface-strong)' : 'transparent',
                color: activeTab === 'branding' ? 'var(--brand)' : 'var(--ink)',
              }}
            >
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tampilan &amp; Branding</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: IDENTITAS & SISTEM */}
      {activeTab === 'identitas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="lg:col-span-7 glass-card p-5 sm:p-6 space-y-5"
          >
            {/* Ringkasan Logo Utama Madrasah */}
            <div
              className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center gap-4"
              style={{
                background: 'var(--surface-subtle)',
                borderColor: 'var(--row-divider)',
              }}
            >
              <MadrasahLogo
                logoUrl={form.logo_utama_url}
                alt={`Logo ${form.nama_madrasah}`}
                sizeClass="w-20 h-20"
                roundedClass="rounded-2xl"
                variant="glass"
                className="mx-auto sm:mx-0"
              />
              <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                <div
                  className="text-sm font-extrabold flex items-center justify-center sm:justify-start gap-1.5"
                  style={{ color: 'var(--ink)' }}
                >
                  <ImagePlus className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                  <span>Logo Utama Madrasah</span>
                </div>
                <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Digunakan pada Header Dashboard, Sidebar, dan Kop Rapor Resmi. Format PNG, JPG,
                  WebP, atau SVG (maks. 2 MB).
                </p>
                {editable && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <input
                      ref={logoUtamaInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => void handleUploadAsset(e, 'logo_utama')}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingSlot !== null}
                      onClick={() => logoUtamaInputRef.current?.click()}
                      className="btn-brand px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      {uploadingSlot === 'logo_utama'
                        ? 'Mengunggah…'
                        : form.logo_utama_url
                          ? 'Ganti Logo'
                          : 'Upload Logo'}
                    </button>
                    {form.logo_utama_url && (
                      <button
                        type="button"
                        disabled={uploadingSlot !== null}
                        onClick={() => void handleResetAsset('logo_utama')}
                        className="px-3.5 py-2 rounded-full bg-rose-500/12 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Hapus Logo
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <h3 className="text-base font-extrabold" style={{ color: 'var(--ink)' }}>
              Identitas Madrasah
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Nama Madrasah *
                </label>
                <input
                  required
                  disabled={!editable}
                  value={form.nama_madrasah}
                  onChange={(e) => setForm({ ...form, nama_madrasah: e.target.value })}
                  placeholder="MA Nurul Islam Tengaran…"
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  NSM
                </label>
                <input
                  disabled={!editable}
                  value={form.nsm}
                  onChange={(e) => setForm({ ...form, nsm: e.target.value })}
                  placeholder="131234040001…"
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  NPSN
                </label>
                <input
                  disabled={!editable}
                  value={form.npsn}
                  onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                  placeholder="20364xxx…"
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Tahun Ajaran (YYYY/YYYY) *
                </label>
                <input
                  required
                  disabled={!editable}
                  placeholder="2026/2027…"
                  value={form.tahun_ajaran}
                  onChange={(e) => setForm({ ...form, tahun_ajaran: e.target.value })}
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Semester Aktif
                </label>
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
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Nama Kepala Madrasah *
                </label>
                <input
                  required
                  disabled={!editable}
                  value={form.nama_kepala}
                  onChange={(e) => setForm({ ...form, nama_kepala: e.target.value })}
                  placeholder="Nurhadi Susilo, M.Pd.…"
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  NIP Kepala Madrasah
                </label>
                <input
                  disabled={!editable}
                  value={form.nip_kepala}
                  onChange={(e) => setForm({ ...form, nip_kepala: e.target.value })}
                  placeholder="19720817 199803 1 004…"
                  className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono disabled:opacity-70"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Alamat Madrasah
              </label>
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
                className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{saving ? 'Menyimpan…' : 'Simpan Pengaturan Madrasah'}</span>
              </button>
            )}
          </form>

          <div className="lg:col-span-5 space-y-5">
            {/* Live Preview Kop Rapor */}
            <div className="glass-card p-5 space-y-3">
              <h3 className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                Pratinjau Kop Rapor
              </h3>
              <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-inner">
                <div className="flex items-center gap-3 pb-2.5 border-b-[3px] border-double border-slate-800">
                  <MadrasahLogo
                    logoUrl={form.logo_utama_url}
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
                <h3
                  className="text-base font-extrabold flex items-center gap-2"
                  style={{ color: 'var(--ink)' }}
                >
                  <Database className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                  <span>Status Supabase</span>
                </h3>
                <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  {supabaseConfigInfo.configured ? 'Terhubung' : 'Mode Demo'}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div
                  className="p-3 rounded-2xl border"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: 'var(--row-divider)',
                  }}
                >
                  <div className="font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    Project URL
                  </div>
                  <div className="font-mono break-all mt-0.5" style={{ color: 'var(--ink)' }}>
                    {supabaseConfigInfo.url || 'Belum dikonfigurasi (localStorage demo)'}
                  </div>
                </div>
                <div
                  className="p-3 rounded-2xl border"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: 'var(--row-divider)',
                  }}
                >
                  <div className="font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    Jenis Kunci Klien
                  </div>
                  <div className="font-bold mt-0.5" style={{ color: 'var(--ink)' }}>
                    {supabaseConfigInfo.keyMode}
                  </div>
                </div>
              </div>

              <div
                className="p-3.5 rounded-2xl text-[11px] flex items-start gap-2 border"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--surface-border)',
                  color: 'var(--ink-muted)',
                }}
              >
                <ShieldCheck
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: 'var(--brand)' }}
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  Aset branding disimpan pada bucket Supabase Storage{' '}
                  <code className="font-mono">madrasah-assets</code> (fallback otomatis base64 jika
                  bucket belum tersedia).
                </p>
              </div>
            </div>

            <div className="glass-card p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                  Ringkasan 13 Tabel
                </h3>
                <button
                  type="button"
                  onClick={() => void refreshAll()}
                  disabled={isFetching}
                  className="text-xs font-bold flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand)' }}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Muat Ulang</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {tableCounts.map((t) => (
                  <div
                    key={t.name}
                    className="px-3 py-2 rounded-xl flex items-center justify-between text-xs border"
                    style={{
                      background: 'var(--surface-subtle)',
                      borderColor: 'var(--row-divider)',
                    }}
                  >
                    <span className="font-mono truncate" style={{ color: 'var(--ink-muted)' }}>
                      {t.name}
                    </span>
                    <span className="font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {t.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TAMPILAN & BRANDING (KHUSUS ADMIN) */}
      {activeTab === 'branding' && isAdminOnly && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {/* 1. Aset Visual */}
          <section className="glass-card p-5 sm:p-6 space-y-4">
            <div>
              <h2
                className="text-base font-extrabold flex items-center gap-2"
                style={{ color: 'var(--ink)' }}
              >
                <ImagePlus className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                <span>Aset Visual &amp; Logo</span>
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Unggah gambar PNG, JPG, SVG, atau WebP (maks. 2 MB). Perubahan langsung tersimpan ke
                Supabase dan aktif seketika.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Logo Halaman Login */}
              <div
                className="p-4 rounded-2xl border flex flex-col justify-between gap-4"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="flex flex-col sm:flex-row md:flex-col items-center md:items-start gap-3 text-center sm:text-left">
                  <AssetPreviewBox
                    src={form.logo_login_url}
                    alt="Pratinjau Logo Halaman Login"
                    slot="logo_login"
                  />
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                      Logo Halaman Login
                    </div>
                    <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                      Tampil khusus di halaman Login HP &amp; Laptop. Default:{' '}
                      <code className="font-mono">/logo-manista.png</code>.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={logoLoginInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void handleUploadAsset(e, 'logo_login')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingSlot !== null}
                    onClick={() => logoLoginInputRef.current?.click()}
                    className="btn-brand px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingSlot === 'logo_login' ? 'Mengunggah…' : 'Upload Logo'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      uploadingSlot !== null ||
                      form.logo_login_url === DEFAULT_PENGATURAN.logo_login_url
                    }
                    onClick={() => void handleResetAsset('logo_login')}
                    className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    style={{ color: 'var(--ink)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Default</span>
                  </button>
                </div>
              </div>

              {/* Logo Utama Madrasah */}
              <div
                className="p-4 rounded-2xl border flex flex-col justify-between gap-4"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="flex flex-col sm:flex-row md:flex-col items-center md:items-start gap-3 text-center sm:text-left">
                  <AssetPreviewBox
                    src={form.logo_utama_url}
                    alt="Pratinjau Logo Utama Madrasah"
                    slot="logo_utama"
                  />
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                      Logo Utama Madrasah
                    </div>
                    <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                      Tampil di Header Dashboard, Sidebar, dan Kop Rapor Resmi.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={logoUtamaInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void handleUploadAsset(e, 'logo_utama')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingSlot !== null}
                    onClick={() => logoUtamaInputRef.current?.click()}
                    className="btn-brand px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingSlot === 'logo_utama' ? 'Mengunggah…' : 'Upload Logo'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingSlot !== null || !form.logo_utama_url}
                    onClick={() => void handleResetAsset('logo_utama')}
                    className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    style={{ color: 'var(--ink)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Default</span>
                  </button>
                </div>
              </div>

              {/* Favicon */}
              <div
                className="p-4 rounded-2xl border flex flex-col justify-between gap-4"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="flex flex-col sm:flex-row md:flex-col items-center md:items-start gap-3 text-center sm:text-left w-full">
                  <AssetPreviewBox
                    src={form.favicon_url}
                    alt="Pratinjau Favicon"
                    slot="favicon"
                  />
                  <div className="space-y-1.5 w-full">
                    <div className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                      Favicon Tab Browser
                    </div>
                    <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                      Memperbarui ikon tab &amp; bookmark otomatis. Default:{' '}
                      <code className="font-mono">/favicon.png</code>.
                    </p>
                    {/* Mini pratinjau tab browser */}
                    <div
                      className="mt-1 inline-flex max-w-full items-center gap-2 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
                      style={{
                        background: 'var(--surface-strong)',
                        borderColor: 'var(--surface-border)',
                        color: 'var(--ink)',
                      }}
                    >
                      <Globe className="w-3 h-3 shrink-0" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                      <span className="truncate">{form.app_title || DEFAULT_PENGATURAN.app_title}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void handleUploadAsset(e, 'favicon')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingSlot !== null}
                    onClick={() => faviconInputRef.current?.click()}
                    className="btn-brand px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingSlot === 'favicon' ? 'Mengunggah…' : 'Upload Favicon'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      uploadingSlot !== null ||
                      form.favicon_url === DEFAULT_PENGATURAN.favicon_url
                    }
                    onClick={() => void handleResetAsset('favicon')}
                    className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    style={{ color: 'var(--ink)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Default</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Pengaturan Tema & Kebijakan Pengguna */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 glass-card p-5 sm:p-6 space-y-4">
              <div>
                <h2
                  className="text-base font-extrabold flex items-center gap-2"
                  style={{ color: 'var(--ink)' }}
                >
                  <Palette className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                  <span>Tema Default Aplikasi</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  Digunakan saat pengguna baru membuka halaman Login atau ketika ganti tema dikunci.
                </p>
              </div>

              <div className="space-y-2.5">
                {themes.map((t) => {
                  const selected = form.tema_default === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setForm({ ...form, tema_default: t.id })}
                      aria-pressed={selected}
                      className="w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                      style={{
                        background: selected ? 'var(--surface-hover)' : 'var(--surface-subtle)',
                        borderColor: selected ? 'var(--brand)' : 'var(--row-divider)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center ring-1 ring-white/40 shadow-sm"
                          style={{
                            background: `linear-gradient(135deg, ${t.swatches[0]} 0%, ${t.swatches[1]} 55%, ${t.swatches[2]} 100%)`,
                          }}
                        >
                          {selected && (
                            <Check className="w-5 h-5 text-white drop-shadow" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                            {t.name}
                          </div>
                          <div className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
                            {t.subtitle}
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <span
                          className="px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0"
                          style={{ background: 'var(--brand)', color: '#fff' }}
                        >
                          Aktif
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Switch: Izinkan Pengguna Ganti Tema Sendiri */}
              <div
                className="p-4 rounded-2xl border flex items-center justify-between gap-4"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                    Izinkan Pengguna Ganti Tema Sendiri
                  </div>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                    Jika dimatikan, tombol ganti tema disembunyikan dan seluruh pengguna mengikuti
                    Tema Default di atas.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.izinkan_ganti_tema}
                  aria-label="Izinkan Pengguna Ganti Tema Sendiri"
                  onClick={() =>
                    setForm({ ...form, izinkan_ganti_tema: !form.izinkan_ganti_tema })
                  }
                  className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
                  style={{
                    background: form.izinkan_ganti_tema ? 'var(--brand)' : 'var(--ink-soft)',
                  }}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      form.izinkan_ganti_tema ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </section>

            {/* 3. Teks Branding & Judul */}
            <section className="lg:col-span-6 glass-card p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <h2
                    className="text-base font-extrabold flex items-center gap-2"
                    style={{ color: 'var(--ink)' }}
                  >
                    <Type className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                    <span>Teks Branding &amp; Judul</span>
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    Atur judul tab browser, nama aplikasi pada header/sidebar, serta teks halaman
                    Login.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="branding-app-title"
                    className="block text-xs font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Judul Tab Browser (&lt;title&gt;) *
                  </label>
                  <input
                    id="branding-app-title"
                    required
                    value={form.app_title}
                    onChange={(e) => setForm({ ...form, app_title: e.target.value })}
                    placeholder="SIAKAD MANISTA — MA Nurul Islam Tengaran…"
                    className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="branding-header-name"
                    className="block text-xs font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Nama Aplikasi / Header *
                  </label>
                  <input
                    id="branding-header-name"
                    required
                    value={form.app_header_name}
                    onChange={(e) => setForm({ ...form, app_header_name: e.target.value })}
                    placeholder="SIAKAD MANISTA…"
                    className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="branding-login-subtitle"
                    className="block text-xs font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Subjudul Halaman Login
                  </label>
                  <textarea
                    id="branding-login-subtitle"
                    rows={2}
                    value={form.login_subtitle}
                    onChange={(e) => setForm({ ...form, login_subtitle: e.target.value })}
                    placeholder="Masuk ke Portal Akademik MA Nurul Islam Tengaran…"
                    className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="branding-login-watermark"
                    className="block text-xs font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Watermark Footer Login
                  </label>
                  <input
                    id="branding-login-watermark"
                    value={form.login_watermark}
                    onChange={(e) => setForm({ ...form, login_watermark: e.target.value })}
                    placeholder="Dibuat oleh MA Nurul Islam Tengaran…"
                    className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving || uploadingSlot !== null}
                  className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </section>
          </div>
        </form>
      )}
    </div>
  );
}
