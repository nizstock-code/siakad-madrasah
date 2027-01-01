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
 * Logo horizontal penuh tanpa kotak persegi sempit.
 * Dibingkai pill kaca lebar cerah halus agar teks gelap pada /logo-manista.png
 * tetap sangat tajam dan terbaca di seluruh 3 tema.
 */
function LoginLogoLockup({
  src,
  alt,
  sizeClass = 'w-64 sm:w-72 max-w-[280px]',
}: {
  src: string;
  alt: string;
  sizeClass?: string;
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
    <div className="inline-flex max-w-full items-center justify-center rounded-2xl bg-white/95 backdrop-blur-md border border-white/70 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.34)] ring-1 ring-inset ring-white/80 px-4 py-1.5">
      <img
        src={trimmed}
        alt={alt}
        onError={() => setFailed(true)}
        className={`${sizeClass} h-auto object-contain select-none`}
      />
    </div>
  );
}

const FEATURE_CARDS = [
  {
    title: 'Multi-Role RBAC',
    desc: 'Hak akses otomatis untuk Admin, Pimpinan, Waka, Wali Kelas, dan Guru.',
    icon: ShieldCheck,
  },
  {
    title: 'Jurnal & Presensi Real-Time',
    desc: 'Pencatatan KBM sesuai jadwal resmi dengan batas waktu pengisian terukur.',
    icon: ClipboardCheck,
  },
  {
    title: 'Penilaian RDM Terpadu',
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
    <div className="login-mesh-bg min-h-screen w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-10 lg:py-10 relative overflow-hidden">
      {/* Lapisan Pola Geometris Islami Mikro */}
      <div className="login-geo-pattern absolute inset-0 pointer-events-none" aria-hidden="true" />

      {/* 4 Ambient Glowing Orbs bergerak halus agar efek refraksi kaca terlihat nyata */}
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

      {/* Kontainer Utama: Mobile Single Glass Card / Desktop Split-Screen Showcase */}
      <main className="w-full max-w-[430px] lg:max-w-[1120px] grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-center relative z-10 fade-in">
        {/* PANEL KIRI (Desktop): Logo Horizontal Besar + Judul + 3 Kartu Fitur Mini Liquid Glass */}
        <section className="hidden lg:flex lg:col-span-6 flex-col items-start space-y-6 pr-2">
          <LoginLogoLockup
            src={loginLogoUrl}
            alt={`Logo ${namaMadrasah}`}
            sizeClass="w-72 xl:w-[310px]"
          />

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

          <div className="space-y-2.5">
            <h1
              className="text-3xl xl:text-[38px] font-extrabold leading-[1.15] tracking-tight"
              style={{ color: 'var(--login-ink)' }}
            >
              Portal Akademik Terpadu {namaMadrasah}
            </h1>
            <p
              className="text-sm xl:text-[15px] leading-relaxed max-w-lg"
              style={{ color: 'var(--login-ink-muted)' }}
            >
              Platform manajemen pembelajaran modern untuk memantau jadwal, jurnal mengajar,
              presensi, dan nilai Rapor Digital Madrasah secara presisi dan real-time.
            </p>
            {(branding.nsm || branding.npsn) && (
              <p
                className="text-xs font-mono tracking-wide pt-0.5"
                style={{ color: 'var(--login-ink-soft)' }}
              >
                {branding.nsm ? `NSM ${branding.nsm}` : ''}
                {branding.nsm && branding.npsn ? ' • ' : ''}
                {branding.npsn ? `NPSN ${branding.npsn}` : ''}
              </p>
            )}
          </div>

          {/* 3 Kartu Fitur Mini Liquid Glass */}
          <div className="w-full grid grid-cols-1 gap-3 pt-1">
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

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="login-glass-pill px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2.5 hover:brightness-110 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            style={{ color: 'var(--login-ink)' }}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConfigured ? 'bg-emerald-400' : 'bg-amber-300'
              }`}
            />
            <span>
              {isConfigured ? 'Terhubung ke Supabase Auth' : 'Belum Konfigurasi Supabase'}
            </span>
            <Database className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
          </button>
        </section>

        {/* PANEL KANAN (Desktop) / KARTU UTAMA (Mobile): True Frosted Liquid Glass Login Card */}
        <section className="lg:col-span-6 w-full flex flex-col items-center">
          <div className="login-liquid-card w-full max-w-[440px] rounded-3xl lg:rounded-[32px] p-6 sm:p-8 xl:p-9">
            {/* Logo Besar Horizontal (Mobile) */}
            <div className="flex flex-col items-center text-center lg:hidden mb-6 space-y-3.5">
              <LoginLogoLockup
                src={loginLogoUrl}
                alt={`Logo ${namaMadrasah}`}
                sizeClass="w-64 sm:w-72 max-w-[280px]"
              />
              <span
                className="login-glass-pill inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold tabular-nums"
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

            {/* Judul Form */}
            <div className="text-center lg:text-left">
              <h2
                className="text-2xl sm:text-[28px] font-extrabold tracking-tight"
                style={{ color: 'var(--login-ink)' }}
              >
                {mode === 'login' ? 'Login' : 'Reset Kata Sandi'}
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

          {/* Watermark elegan di bawah kartu */}
          <footer
            className="mt-5 text-center text-[12px] font-medium tracking-wide"
            style={{ color: 'var(--login-ink-muted)' }}
          >
            {loginWatermark}
          </footer>
        </section>
      </main>

      <SetupGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
