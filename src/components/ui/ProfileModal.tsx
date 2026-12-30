import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_META } from '../../lib/constants';
import {
  compressAvatarToDataUrl,
  formatNamaDenganGelar,
  splitNamaDanGelar,
} from '../../lib/profileHelpers';
import { supabase } from '../../lib/supabase';
import { profileSelfUpdateSchema } from '../../lib/validation';
import { Modal } from './Modal';
import { UserAvatar } from './UserAvatar';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

const ALLOWED_AVATAR_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function extFromMime(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const {
    profile,
    authUser,
    effectiveRole,
    effectiveRoles,
    isDemoMode,
    isPreviewingRole,
    updateCurrentProfile,
  } = useAuth();
  const { refreshAll } = useData();
  const { showToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [gelarDepan, setGelarDepan] = useState('');
  const [namaInti, setNamaInti] = useState('');
  const [gelarBelakang, setGelarBelakang] = useState('');
  const [nip, setNip] = useState('');
  const [email, setEmail] = useState('');
  const [noHp, setNoHp] = useState('');
  const [alamat, setAlamat] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !profile) return;
    const parts = splitNamaDanGelar(profile);
    setGelarDepan(parts.gelar_depan);
    setNamaInti(parts.nama_inti);
    setGelarBelakang(parts.gelar_belakang);
    setNip(profile.nip || '');
    setEmail(profile.email || '');
    setNoHp(profile.no_hp || '');
    setAlamat(profile.alamat || '');
    setAvatarUrl(profile.avatar_url || '');
    setPassword('');
    setConfirmPassword('');
    setShowPasswordSection(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormError(null);
  }, [open, profile]);

  const previewDisplayName = useMemo(
    () => formatNamaDenganGelar(namaInti, gelarDepan, gelarBelakang),
    [namaInti, gelarDepan, gelarBelakang]
  );

  if (!profile) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      showToast('Format foto profil harus PNG, JPG, atau WebP.', 'error');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      showToast('Ukuran foto profil maksimal 2 MB.', 'error');
      return;
    }

    setUploadingPhoto(true);
    setFormError(null);
    try {
      let nextUrl = '';

      if (!isDemoMode && !isPreviewingRole && supabase && authUser) {
        const ext = extFromMime(file.type);
        const storagePath = `avatars/${authUser.id}/avatar.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('madrasah-assets')
          .upload(storagePath, file, {
            cacheControl: '3600',
            upsert: true,
            contentType: file.type,
          });

        if (!uploadErr) {
          const { data: pubData } = supabase.storage
            .from('madrasah-assets')
            .getPublicUrl(storagePath);
          nextUrl = `${pubData.publicUrl}?v=${Date.now()}`;
        } else {
          // Fallback otomatis ke data URL terkompresi jika policy bucket belum dijalankan
          nextUrl = await compressAvatarToDataUrl(file, 256);
        }
      } else {
        nextUrl = await compressAvatarToDataUrl(file, 256);
      }

      setAvatarUrl(nextUrl);
      showToast('Pratinjau foto profil siap. Klik Simpan Perubahan untuk menerapkan.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses foto profil.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setAvatarUrl('');
    showToast('Foto profil dihapus dari pratinjau. Klik Simpan Perubahan untuk menerapkan.', 'info');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = profileSelfUpdateSchema.safeParse({
      gelar_depan: gelarDepan,
      nama_inti: namaInti,
      gelar_belakang: gelarBelakang,
      nip,
      email,
      no_hp: noHp,
      alamat,
      avatar_url: avatarUrl,
      password: showPasswordSection ? password : '',
      confirm_password: showPasswordSection ? confirmPassword : '',
    });

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Periksa kembali isian formulir profil.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }

    setSaving(true);
    try {
      const result = await updateCurrentProfile({
        gelar_depan: parsed.data.gelar_depan,
        nama_inti: parsed.data.nama_inti,
        gelar_belakang: parsed.data.gelar_belakang,
        nip: parsed.data.nip,
        email: parsed.data.email,
        no_hp: parsed.data.no_hp,
        alamat: parsed.data.alamat,
        avatar_url: parsed.data.avatar_url ?? '',
        password: parsed.data.password || undefined,
      });

      if (result.error) {
        setFormError(result.error);
        showToast(result.error, 'error');
        return;
      }

      if (isDemoMode) {
        await refreshAll();
      }
      showToast(result.notice || 'Profil pengguna berhasil diperbarui.');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan perubahan profil.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ubah Profil Pengguna"
      subtitle="Perbarui foto profil, biodata akademik, kontak, dan keamanan akun Anda."
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-h-[82vh] overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5"
      >
        {/* Status pratinjau jika admin sedang melihat role lain */}
        {isPreviewingRole && (
          <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-xs text-amber-700 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
            <p className="leading-relaxed">
              Anda sedang berada di <strong>Mode Pratinjau Role</strong>. Perubahan pada profil
              pratinjau ini disimpan secara lokal di perangkat Anda dan langsung tampil di Header,
              Sidebar, serta Dashboard.
            </p>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            aria-live="polite"
            className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-600 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed">{formError}</span>
          </div>
        )}

        {/* Kartu Upload & Pratinjau Foto Profil */}
        <div
          className="p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center gap-4"
          style={{
            background: 'var(--surface-subtle)',
            borderColor: 'var(--row-divider)',
          }}
        >
          <div className="relative mx-auto sm:mx-0 shrink-0">
            <UserAvatar
              src={avatarUrl}
              name={previewDisplayName}
              role={effectiveRole}
              sizePx={84}
              sizeClass="w-[84px] h-[84px]"
              textClass="text-2xl"
              roundedClass="rounded-full"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Unggah foto profil baru"
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full btn-brand flex items-center justify-center shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
            <div>
              <div
                className="text-sm sm:text-base font-extrabold truncate"
                style={{ color: 'var(--ink)' }}
              >
                {previewDisplayName}
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mt-1">
                {effectiveRoles.map((rk) => (
                  <span
                    key={rk}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${ROLE_META[rk].color}`}
                  >
                    {ROLE_META[rk].label}
                    {rk === 'wali_kelas' && profile.kelas_binaan ? ` ${profile.kelas_binaan}` : ''}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Format PNG, JPG, atau WebP (maks. 2&nbsp;MB). Langsung diterapkan pada Avatar Header,
              Sidebar, dan Sambutan Dashboard.
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
                aria-label="Pilih berkas foto profil"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="btn-brand px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                {uploadingPhoto ? 'Memproses…' : avatarUrl ? 'Ganti Foto' : 'Upload Foto'}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemovePhoto}
                  className="px-3 py-1.5 rounded-full bg-rose-500/12 text-rose-600 hover:bg-rose-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Hapus Foto
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bagian 1: Identitas & Gelar */}
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
            <User className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            <span>Identitas &amp; Gelar Akademik</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-3">
              <label
                htmlFor="profile-gelar-depan"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                Gelar Depan
              </label>
              <input
                id="profile-gelar-depan"
                name="gelar_depan"
                type="text"
                autoComplete="honorific-prefix"
                value={gelarDepan}
                onChange={(e) => setGelarDepan(e.target.value)}
                placeholder="Dr. H.…"
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="profile-nama-inti"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                Nama Lengkap *
              </label>
              <input
                id="profile-nama-inti"
                name="nama_inti"
                type="text"
                required
                autoComplete="name"
                value={namaInti}
                onChange={(e) => setNamaInti(e.target.value)}
                placeholder="Ahmad Fauzan…"
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="profile-gelar-belakang"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                Gelar Belakang
              </label>
              <input
                id="profile-gelar-belakang"
                name="gelar_belakang"
                type="text"
                autoComplete="honorific-suffix"
                value={gelarBelakang}
                onChange={(e) => setGelarBelakang(e.target.value)}
                placeholder="S.Kom., M.Pd.I.…"
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="profile-nip"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                NIP / NUPTK
              </label>
              <input
                id="profile-nip"
                name="nip"
                type="text"
                inputMode="numeric"
                spellCheck={false}
                autoComplete="off"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="198805142014031002…"
                className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                Email *
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ink-soft)' }}
                  aria-hidden="true"
                />
                <input
                  id="profile-email"
                  name="email"
                  type="email"
                  required
                  spellCheck={false}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@manista.sch.id…"
                  className="glass-input w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-sm font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="profile-hp"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                No. HP / WhatsApp
              </label>
              <div className="relative">
                <Phone
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ink-soft)' }}
                  aria-hidden="true"
                />
                <input
                  id="profile-hp"
                  name="no_hp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  placeholder="081228451001…"
                  className="glass-input w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-alamat"
                className="block text-xs font-bold mb-1"
                style={{ color: 'var(--ink-muted)' }}
              >
                Alamat
              </label>
              <div className="relative">
                <MapPin
                  className="w-4 h-4 absolute left-3.5 top-3 pointer-events-none"
                  style={{ color: 'var(--ink-soft)' }}
                  aria-hidden="true"
                />
                <textarea
                  id="profile-alamat"
                  name="alamat"
                  rows={2}
                  autoComplete="street-address"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Jl. Raya Tengaran No. 18, Kab. Semarang…"
                  className="glass-input w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-sm resize-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bagian 2: Opsi Ganti Kata Sandi */}
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{
            background: 'var(--surface-subtle)',
            borderColor: 'var(--row-divider)',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <KeyRound className="w-4 h-4 shrink-0" style={{ color: 'var(--brand)' }} aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                  Keamanan &amp; Kata Sandi
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Opsional — isi hanya jika ingin mengganti kata sandi akun.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPasswordSection((v) => !v);
                setPassword('');
                setConfirmPassword('');
              }}
              aria-expanded={showPasswordSection}
              className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 hover:brightness-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              {showPasswordSection ? 'Batalkan' : 'Ganti Kata Sandi'}
            </button>
          </div>

          {showPasswordSection && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="profile-new-password"
                  className="block text-xs font-bold mb-1"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Kata Sandi Baru (min. 6 karakter)
                </label>
                <div className="relative">
                  <input
                    id="profile-new-password"
                    name="new_password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi baru…"
                    className="glass-input w-full pl-3.5 pr-10 py-2.5 rounded-2xl text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi baru' : 'Lihat kata sandi baru'}
                    className="p-1.5 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-confirm-password"
                  className="block text-xs font-bold mb-1"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    id="profile-confirm-password"
                    name="confirm_password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru…"
                    className="glass-input w-full pl-3.5 pr-10 py-2.5 rounded-2xl text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi kata sandi'
                        : 'Lihat konfirmasi kata sandi'
                    }
                    className="p-1.5 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Tombol Aksi */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-end gap-2.5"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold hover:brightness-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || uploadingPhoto}
            className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
