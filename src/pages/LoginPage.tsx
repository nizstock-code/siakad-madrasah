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

/**
 * Logo horizontal transparan penuh tanpa kotak/card putih solid.
 * Pada tema gelap (Classic Madrasah & Dark Glassmorphism), aura radial lembut
 * dan drop-shadow halus menjaga teks gelap pada /logo-manista.png tetap tajam.
 */
function LoginLogoClean({
  src,
  alt,
  sizeClass = 'w-60 sm:w-64 md:w-72',
  className = '',
}: {
  src: string;
  alt: string;
  sizeClass?: string;
  className?: string;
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
        sizeClass="w-20 h-20"
        roundedClass="rounded-2xl"
        variant="glass"
      />
    );
  }

  return (
    <div className={`relative inline-flex max-w-full items-center justify-center ${className}`}>
      <span className="login-logo-aura" aria-hidden="true" />
      <img
        src={trimmed}
        alt={alt}
        onError={() => setFailed(true)}
        className={`login-logo-img relative z-10 ${sizeClass} h-auto object-contain select-none`}
      />
    </div>
  );
}

const FEATURE_CARDS = [
  {
    title: 'Multi-Role RBAC',
    desc: 'Hak akses otomatis untuk Admin, Kepala Madrasah, Waka, Wali Kelas, dan Guru.',
    icon: ShieldCheck,
  },
  {
    title: 'Jurnal & Presensi Real-Time',
    desc: 'Pencatatan KBM sesuai jadwal resmi dengan batas waktu pengisian terukur.',
    icon: ClipboardCheck,
  },
  {
    title: 'Penilaian Kurikulum Merdeka RDM',
    desc: 'Input nilai Sumatif Lingkup Materi & SAS siap ekspor ke format RDM.',
    icon: BookCheck,
  },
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
  const loginSubtitle = branding.login_subtitle || DEFAULT_PENGATURAN.login_subtitle;
  const loginWatermark = branding.login_watermark || DEFAULT_PENGATURAN.login_watermark;
  const namaMadrasah = branding.nama_madrasah || DEFAULT_PENGATURAN.nama_madrasah;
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
    <div className="login-mesh-bg min-h-screen w-full relative overflow-x-hidden">
      {/* Lapisan Pola Geometris Islami super halus (opacity 5%) */}
      <div className="login-geo-pattern fixed inset-0 pointer-events-none" aria-hidden="true" />

      {/* 4 Ambient Glowing Orbs bergerak halus di belakang kaca */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="login-orb login-orb-a" />
        <div className="login-orb login-orb-b" />
        <div className="login-orb login-orb-c" />
        <div className="login-orb login-orb-d" />
      </div>

      {/* Tombol Ganti Tema di pojok kanan atas layar (HP & Desktop) */}
      {allowUserThemeSwitch && (
        <div className="fixed top-4 right-4 z-30">
          <ThemeSwitcher variant="header" />
        </div>
      )}

      {/* Split-Screen 50:50 Penuh di Desktop, 1 Kolom Proporsional di Mobile */}
      <main className="relative z-10 min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 fade-in">
        {/* SETENGAH KIRI (Desktop): Panel Branding & Info */}
        <section
          className="hidden lg:flex flex-col justify-between px-10 xl:px-16 py-10 xl:py-12 border-r"
          style={{ borderColor: 'var(--login-split-divider)' }}
        >
          {/* Atas Kiri: Logo Transparan Lega */}
          <div className="flex items-start">
            <LoginLogoClean
              src={loginLogoUrl}
              alt={`Logo ${namaMadrasah}`}
              sizeClass="w-64 xl:w-72"
              className="-mt-4 -ml-2"
            />
          </div>

          {/* Tengah Kiri: Badge, Headline, Deskripsi & 3 Kartu Fitur Kaca */}
          <div className="my-auto py-8 max-w-xl space-y-6">
            <div
              className="login-glass-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tabular-nums"
              style={{ color: 'var(--login-ink)' }}
            >
              <CalendarRange
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--login-accent-gold)' }}
                aria-hidden="true"
              />
              <span>
                TP {tahunAjaran} • Semester {semesterAktif}
              </span>
            </div>

            <div className="space-y-3">
              <h1
                className="text-3xl xl:text-[42px] font-extrabold leading-[1.12] tracking-tight"
                style={{ color: 'var(--login-ink)' }}
              >
                Sistem Informasi Akademik Terpadu
              </h1>
              <p
                className="text-sm xl:text-[15px] leading-relaxed"
                style={{ color: 'var(--login-ink-muted)' }}
              >
                Kelola kegiatan belajar mengajar, jurnal presensi real-time, dan penilaian RDM{' '}
                {namaMadrasah} dalam satu portal modern yang terintegrasi.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1">
              {FEATURE_CARDS.map(({ title, desc, icon: Icon }) => (
                <div
                  key={title}
                  className="login-feature-tile rounded-2xl px-4 py-3.5 flex items-start gap-3.5"
                >
                  <div
                    className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border border-white/25 bg-white/12"
                    style={{ color: 'var(--login-accent)' }}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[13.5px] font-extrabold tracking-tight"
                      style={{ color: 'var(--login-ink)' }}
                    >
                      {title}
                    </div>
                    <p
                      className="text-xs leading-relaxed mt-0.5"
                      style={{ color: 'var(--login-ink-muted)' }}
                    >
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bawah Kiri: Watermark & Status Koneksi Supabase */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <p
              className="text-xs font-medium tracking-wide"
              style={{ color: 'var(--login-ink-muted)' }}
            >
              {loginWatermark}
            </p>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="login-glass-pill px-3.5 py-1.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-2 hover:brightness-110 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              style={{ color: 'var(--login-ink)' }}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isConfigured ? 'bg-emerald-400' : 'bg-amber-300'
                }`}
              />
              <span>{isConfigured ? 'Supabase Aktif' : 'Belum Konfigurasi'}</span>
              <Database className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* SETENGAH KANAN (Desktop) / 1 KOLOM PENUH (Mobile): Panel Form Login */}
        <section className="flex flex-col items-center justify-center px-4 py-6 sm:px-6 lg:px-12 lg:py-10 min-h-screen lg:min-h-0">
          {/* Header Mobile: Logo Transparan Besar + Badge TP */}
          <div className="flex flex-col items-center text-center lg:hidden mb-5">
            <LoginLogoClean
              src={loginLogoUrl}
              alt={`Logo ${namaMadrasah}`}
              sizeClass="w-60 sm:w-64"
              className="-mt-4"
            />
            <span
              className="login-glass-pill -mt-1 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold tabular-nums"
              style={{ color: 'var(--login-ink)' }}
            >
              <CalendarRange
                className="w-3 h-3 shrink-0"
                style={{ color: 'var(--login-accent-gold)' }}
                aria-hidden="true"
              />
              <span>
                TP {tahunAjaran} • Semester {semesterAktif}
              </span>
            </span>
          </div>

          {/* Kartu Login Liquid Glass */}
          <div className="login-liquid-card w-full max-w-md rounded-3xl p-6 sm:p-8 ring-1 ring-inset ring-white/25">
            <div className="text-center lg:text-left">
              <h2
                className="text-2xl sm:text-[26px] font-extrabold tracking-tight"
                style={{ color: 'var(--login-ink)' }}
              >
                {mode === 'login' ? 'Masuk ke Akun' : 'Reset Kata Sandi'}
              </h2>
              <p
                className="text-[13px] sm:text-sm mt-1.5 leading-relaxed"
                style={{ color: 'var(--login-ink-muted)' }}
              >
                {mode === 'login'
                  ? loginSubtitle
                  : 'Masukkan username atau email terdaftar untuk menerima tautan pemulihan.'}
              </p>
            </div>

            {!isConfigured && (
              <div className="mt-4 p-3.5 rounded-2xl bg-amber-400/20 border border-amber-300/45 text-xs flex items-start gap-2.5 backdrop-blur-md">
                <AlertCircle
                  className="w-4 h-4 shrink-0 mt-0.5 text-amber-300"
                  aria-hidden="true"
                />
                <div className="space-y-1" style={{ color: 'var(--login-ink)' }}>
                  <p className="font-bold">Supabase belum dikonfigurasi.</p>
                  <p className="leading-relaxed opacity-90">
                    Isi <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.{' '}
                    <button
                      type="button"
                      onClick={() => setGuideOpen(true)}
                      className="underline font-bold cursor-pointer"
                    >
                      Panduan
                    </button>
                  </p>
                </div>
              </div>
            )}

            {(formError || authError) && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-2xl bg-rose-500/22 border border-rose-300/50 text-xs flex items-start gap-2.5 backdrop-blur-md"
                style={{ color: 'var(--login-ink)' }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
                <span className="leading-relaxed">{formError || authError}</span>
              </div>
            )}

            {mode === 'reset' && resetSent && (
              <div
                className="mt-4 p-3.5 rounded-2xl bg-emerald-500/22 border border-emerald-300/50 text-xs flex items-start gap-2.5 backdrop-blur-md"
                style={{ color: 'var(--login-ink)' }}
              >
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300"
                  aria-hidden="true"
                />
                <span>Periksa kotak masuk atau folder spam email Anda untuk tautan reset.</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="auth-identifier"
                  className="block text-xs font-bold tracking-wide mb-1.5"
                  style={{ color: 'var(--login-ink-muted)' }}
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
                    className="login-recessed-input w-full pl-4 pr-11 py-3.5 rounded-2xl text-sm"
                  />
                  <User
                    className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--login-ink-soft)' }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              {mode === 'login' && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-bold tracking-wide mb-1.5"
                    style={{ color: 'var(--login-ink-muted)' }}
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
                      className="login-recessed-input w-full pl-4 pr-11 py-3.5 rounded-2xl text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="p-1.5 rounded-lg absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                      style={{ color: 'var(--login-ink-muted)' }}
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
                      className="w-4 h-4 rounded border-white/40 bg-white/15 accent-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    />
                    <span style={{ color: 'var(--login-ink-muted)' }}>Ingat Saya</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setFormError(null);
                      setResetSent(false);
                    }}
                    className="text-xs font-semibold hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    style={{ color: 'var(--login-accent)' }}
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="login-cta-btn w-full py-3.5 rounded-2xl text-sm font-bold tracking-wide flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer mt-2"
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
                  className="w-full py-2 text-xs font-bold hover:opacity-100 opacity-85 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  style={{ color: 'var(--login-ink-muted)' }}
                >
                  Kembali ke halaman Login
                </button>
              )}
            </form>

            {isDemoMode && (
              <div className="mt-5 p-3.5 rounded-2xl border border-cyan-300/35 bg-cyan-500/15 backdrop-blur-md space-y-2">
                <div className="text-xs font-extrabold" style={{ color: 'var(--login-ink)' }}>
                  Mode Demo Lokal Aktif
                </div>
                <p
                  className="text-[11px] leading-relaxed"
                  style={{ color: 'var(--login-ink-muted)' }}
                >
                  Pilih akun pratinjau tanpa koneksi Supabase:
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
                        className="login-glass-pill px-3 py-2 rounded-xl text-left hover:brightness-110 transition-all cursor-pointer"
                      >
                        <div
                          className="text-[11.5px] font-extrabold truncate"
                          style={{ color: 'var(--login-ink)' }}
                        >
                          {dp.nama}
                        </div>
                        <div
                          className="text-[10px] font-semibold truncate"
                          style={{ color: 'var(--login-accent)' }}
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

          {/* Watermark Mobile di bawah kartu */}
          <footer className="lg:hidden mt-5 flex flex-col items-center gap-2 text-center">
            <p
              className="text-[11.5px] font-medium tracking-wide"
              style={{ color: 'var(--login-ink-muted)' }}
            >
              {loginWatermark}
            </p>
            {!isConfigured && (
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="login-glass-pill px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--login-ink)' }}
              >
                <Database className="w-3 h-3" aria-hidden="true" />
                <span>Panduan Koneksi Supabase</span>
              </button>
            )}
          </footer>
        </section>
      </main>

      <SetupGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
