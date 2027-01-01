import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookCheck,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_PENGATURAN, normalizeRoles, ROLE_META } from '../lib/constants';
import { getDemoProfiles } from '../lib/demoStore';
import { getRememberMe, setRememberMe } from '../lib/supabase';
import { MadrasahLogo } from '../components/ui/MadrasahLogo';
import { SetupGuideModal } from '../components/ui/SetupGuideModal';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';

function LoginLogoImage({
  src,
  alt,
  sizeClass,
}: {
  src: string;
  alt: string;
  sizeClass: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmed = (src || '').trim();
  if (!trimmed || failed) {
    return (
      <MadrasahLogo
        logoUrl=""
        alt={alt}
        sizeClass={sizeClass}
        roundedClass="rounded-2xl"
        variant="glass"
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-2xl bg-white/90 border border-white/60 shadow-lg p-1.5 flex items-center justify-center shrink-0 overflow-hidden`}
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

const FEATURE_BADGES = [
  { label: 'Multi-Role RBAC', icon: ShieldCheck },
  { label: 'Jurnal & Presensi Real-Time', icon: ClipboardCheck },
  { label: 'Penilaian RDM', icon: BookCheck },
] as const;

export function LoginPage() {
  const { signIn, signInDemo, resetPassword, isConfigured, isDemoMode, authError } = useAuth();
  const { branding, allowUserThemeSwitch } = useTheme();
  const { showToast } = useToast();
  const demoProfiles = isDemoMode ? getDemoProfiles() : [];

  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMeState] = useState<boolean>(() => getRememberMe());
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const loginLogoUrl = branding.logo_login_url || DEFAULT_PENGATURAN.logo_login_url;
  const loginSubtitle =
    branding.login_subtitle || DEFAULT_PENGATURAN.login_subtitle;
  const loginWatermark =
    branding.login_watermark || DEFAULT_PENGATURAN.login_watermark;
  const namaMadrasah =
    branding.nama_madrasah || DEFAULT_PENGATURAN.nama_madrasah;
  const tahunAjaran = branding.tahun_ajaran || DEFAULT_PENGATURAN.tahun_ajaran;
  const semesterAktif = branding.semester_aktif || DEFAULT_PENGATURAN.semester_aktif;

  const handleToggleRemember = (checked: boolean) => {
    setRememberMeState(checked);
    setRememberMe(checked);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (mode === 'reset') {
        const emailValue = identifier.trim().toLowerCase().includes('@')
          ? identifier.trim().toLowerCase()
          : `${identifier.trim().toLowerCase()}@manista.sch.id`;
        const { error } = await resetPassword(emailValue);
        if (error) {
          setFormError(error);
          return;
        }
        setResetSent(true);
        showToast('Tautan reset kata sandi telah dikirim ke email Anda.', 'info');
        return;
      }

      setRememberMe(rememberMe);
      const { error } = await signIn(identifier, password);
      if (error) {
        setFormError(error);
        return;
      }
      showToast('Berhasil masuk ke Portal Akademik.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page-bg min-h-screen w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 lg:p-8 relative overflow-x-hidden">
      {/* Efek Bokeh / Kedalaman Latar */}
      <div className="liquid-bg-orbs" aria-hidden="true">
        <div className="liquid-orb liquid-orb-1" />
        <div className="liquid-orb liquid-orb-2" />
        <div className="liquid-orb liquid-orb-3" />
      </div>

      {/* Tombol Ganti Tema (HP: pojok kanan atas layar; disembunyikan jika dikunci Admin) */}
      {allowUserThemeSwitch && (
        <div className="fixed top-4 right-4 z-30 lg:hidden">
          <ThemeSwitcher variant="header" />
        </div>
      )}

      {/* Kartu Utama: Mobile Floating Glass / Desktop Split-Screen Glassmorphism */}
      <main className="w-full max-w-[420px] lg:max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 login-glass-card rounded-3xl lg:rounded-[32px] overflow-hidden relative z-10 fade-in">
        {/* Sisi Kiri (Hanya Desktop): Panel Branding Elegan */}
        <section className="hidden lg:flex lg:col-span-6 login-split-brand p-10 text-white flex-col justify-between relative overflow-hidden">
          <div
            className="absolute -right-20 -bottom-20 w-72 h-72 rounded-full blur-3xl pointer-events-none"
            style={{ background: 'var(--login-panel-accent)' }}
            aria-hidden="true"
          />
          <div
            className="absolute -left-16 top-16 w-48 h-48 rounded-full bg-white/12 blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-col items-start">
            <LoginLogoImage
              src={loginLogoUrl}
              alt={`Logo ${namaMadrasah}`}
              sizeClass="w-20 h-20"
            />

            <div className="mt-6 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-sm tabular-nums"
              style={{
                background: 'var(--login-badge-bg)',
                borderColor: 'var(--login-badge-border)',
              }}
            >
              <CalendarRange className="w-3.5 h-3.5 text-amber-200 shrink-0" aria-hidden="true" />
              <span>
                Tahun Pelajaran {tahunAjaran} • Semester {semesterAktif}
              </span>
            </div>

            <h1 className="mt-5 text-[30px] font-extrabold leading-tight tracking-tight">
              {branding.app_header_name || 'SIAKAD MANISTA'}
            </h1>
            <p className="mt-1.5 text-base font-semibold text-white/90">
              {namaMadrasah}
            </p>

            {(branding.nsm || branding.npsn) && (
              <p className="mt-2 text-xs font-mono text-white/75">
                {branding.nsm ? `NSM ${branding.nsm}` : ''}
                {branding.nsm && branding.npsn ? ' • ' : ''}
                {branding.npsn ? `NPSN ${branding.npsn}` : ''}
              </p>
            )}

            <p className="mt-4 text-sm text-white/85 leading-relaxed max-w-md">
              Sistem informasi akademik terpadu untuk mendukung administrasi madrasah,
              pembelajaran harian, presensi real-time, dan pengelolaan nilai Rapor Digital
              Madrasah.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {FEATURE_BADGES.map(({ label, icon: Icon }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-sm"
                  style={{
                    background: 'var(--login-badge-bg)',
                    borderColor: 'var(--login-badge-border)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 text-emerald-200 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-10 pt-5 border-t border-white/15">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="w-full py-2.5 px-4 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/25 backdrop-blur-sm text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <span className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isConfigured ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
                <span>
                  {isConfigured ? 'Terhubung ke Supabase Auth' : 'Belum Konfigurasi Supabase'}
                </span>
              </span>
              <Database className="w-4 h-4 shrink-0 text-white/85" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Sisi Kanan (Desktop) / Kartu Utama (Mobile): Form Login Liquid Glass */}
        <section className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between relative">
          {/* Tombol Ganti Tema Desktop di pojok kanan atas panel form */}
          {allowUserThemeSwitch && (
            <div className="hidden lg:flex justify-end mb-2 -mt-2 -mr-2">
              <ThemeSwitcher variant="header" />
            </div>
          )}

          <div className="my-auto">
            {/* Header Logo Mobile */}
            <div className="flex flex-col items-center text-center lg:hidden mb-5">
              <LoginLogoImage
                src={loginLogoUrl}
                alt={`Logo ${namaMadrasah}`}
                sizeClass="w-20 h-20"
              />
              <span
                className="mt-3 px-3 py-1 rounded-full text-[11px] font-semibold tabular-nums border"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--surface-border)',
                  color: 'var(--brand)',
                }}
              >
                TP {tahunAjaran} • Semester {semesterAktif}
              </span>
            </div>

            <div className="text-center lg:text-left">
              <h2
                className="text-2xl sm:text-[28px] font-extrabold tracking-tight"
                style={{ color: 'var(--ink)' }}
              >
                {mode === 'login' ? 'Login' : 'Reset Kata Sandi'}
              </h2>
              <p
                className="text-[13px] sm:text-sm mt-1.5 leading-relaxed"
                style={{ color: 'var(--ink-muted)' }}
              >
                {mode === 'login'
                  ? loginSubtitle
                  : 'Masukkan username atau email terdaftar untuk menerima tautan pemulihan kata sandi.'}
              </p>
            </div>

            {!isConfigured && (
              <div className="mt-4 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-800 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">Supabase belum dikonfigurasi.</p>
                  <p className="leading-relaxed">
                    Isi <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> pada file lingkungan.{' '}
                    <button
                      type="button"
                      onClick={() => setGuideOpen(true)}
                      className="underline font-bold cursor-pointer"
                    >
                      Lihat panduan
                    </button>
                  </p>
                </div>
              </div>
            )}

            {(formError || authError) && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-700 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                <span className="leading-relaxed">{formError || authError}</span>
              </div>
            )}

            {mode === 'reset' && resetSent && (
              <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-700 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                <span>Silakan periksa kotak masuk atau folder spam email Anda untuk tautan reset.</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="auth-identifier"
                  className="block text-xs font-bold mb-1.5"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Username / Email
                </label>
                <div className="relative">
                  <input
                    id="auth-identifier"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    spellCheck={false}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: admin atau nama@manista.sch.id…"
                    className="login-glass-input w-full pl-4 pr-11 py-3 rounded-2xl text-sm"
                  />
                  <User
                    className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--ink-soft)' }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              {mode === 'login' && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-bold mb-1.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi…"
                      className="login-glass-input w-full pl-4 pr-11 py-3 rounded-2xl text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="p-1.5 rounded-lg absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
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
              )}

              {mode === 'login' && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => handleToggleRemember(e.target.checked)}
                      className="w-4 h-4 rounded accent-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                    />
                    <span style={{ color: 'var(--ink)' }}>Ingat Saya</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setFormError(null);
                      setResetSent(false);
                    }}
                    className="text-xs font-semibold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded"
                    style={{ color: 'var(--brand)' }}
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="login-btn-primary w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {mode === 'login' && !submitting && (
                  <Lock className="w-4 h-4 opacity-90" aria-hidden="true" />
                )}
                <span>
                  {submitting
                    ? 'Memproses…'
                    : mode === 'login'
                      ? 'Masuk'
                      : 'Kirim Tautan Reset'}
                </span>
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFormError(null);
                  }}
                  className="w-full py-2 text-xs font-bold hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-lg"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Kembali ke halaman Login
                </button>
              )}
            </form>

            {isDemoMode && (
              <div className="mt-5 p-3.5 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 space-y-2">
                <div className="text-xs font-extrabold text-cyan-800">
                  Mode Demo Lokal Aktif
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Pilih akun pratinjau untuk mencoba portal tanpa koneksi Supabase:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {demoProfiles.map((dp) => {
                    const rList = normalizeRoles(dp.roles, dp.role);
                    return (
                      <button
                        key={dp.id}
                        type="button"
                        onClick={() => {
                          signInDemo(dp.id);
                          showToast(`Masuk sebagai ${dp.nama} (Mode Demo).`, 'info');
                        }}
                        className="glass-pill px-3 py-2 rounded-xl text-left hover:brightness-95 transition-colors cursor-pointer"
                      >
                        <div
                          className="text-[11.5px] font-extrabold truncate"
                          style={{ color: 'var(--ink)' }}
                        >
                          {dp.nama}
                        </div>
                        <div
                          className="text-[10px] font-semibold truncate"
                          style={{ color: 'var(--brand)' }}
                        >
                          {rList.map((r) => ROLE_META[r].label).join(' + ')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Watermark Dinamis di bagian bawah kartu */}
          <footer
            className="mt-7 pt-4 border-t text-center text-[11.5px] font-medium"
            style={{
              borderColor: 'var(--row-divider)',
              color: 'var(--ink-muted)',
            }}
          >
            {loginWatermark}
          </footer>
        </section>
      </main>

      <SetupGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
