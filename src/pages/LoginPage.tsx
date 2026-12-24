import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_PENGATURAN, normalizeRoles, ROLE_META } from '../lib/constants';
import { getDemoProfiles } from '../lib/demoStore';
import { SetupGuideModal } from '../components/ui/SetupGuideModal';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';

export function LoginPage() {
  const { signIn, signInDemo, resetPassword, isConfigured, isDemoMode, authError } = useAuth();
  const { showToast } = useToast();
  const demoProfiles = isDemoMode ? getDemoProfiles() : [];

  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (mode === 'reset') {
        const { error } = await resetPassword(email);
        if (error) {
          setFormError(error);
          return;
        }
        setResetSent(true);
        showToast('Tautan reset kata sandi telah dikirim ke email Anda.', 'info');
        return;
      }
      const { error } = await signIn(email, password);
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
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Fluid Bokeh Orbs */}
      <div className="liquid-bg-orbs" aria-hidden="true">
        <div className="liquid-orb liquid-orb-1" />
        <div className="liquid-orb liquid-orb-2" />
        <div className="liquid-orb liquid-orb-3" />
      </div>

      {/* Floating Theme Switcher */}
      <div className="fixed top-4 right-4 z-30">
        <ThemeSwitcher variant="header" />
      </div>

      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 glass-card rounded-[32px] overflow-hidden relative z-10 fade-in">
        {/* Sisi Kiri: Branding Liquid Glass */}
        <div
          className="lg:col-span-5 p-7 sm:p-9 text-white flex flex-col justify-between relative overflow-hidden"
          style={{
            background:
              'linear-gradient(155deg, rgba(139, 92, 246, 0.92) 0%, rgba(99, 102, 241, 0.88) 52%, rgba(6, 182, 212, 0.82) 100%)',
          }}
        >
          <div className="absolute -right-14 -bottom-14 w-56 h-56 rounded-full bg-white/15 blur-xl pointer-events-none" />
          <div className="absolute -left-10 top-10 w-36 h-36 rounded-full bg-cyan-300/20 blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-white/25 backdrop-blur-md border border-white/40 flex items-center justify-center shadow-lg mb-5">
              <svg viewBox="0 0 32 32" className="w-8 h-8 text-white" fill="none" aria-hidden="true">
                <rect
                  x="7"
                  y="7"
                  width="18"
                  height="18"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="2.3"
                />
                <rect
                  x="7"
                  y="7"
                  width="18"
                  height="18"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  transform="rotate(45 16 16)"
                />
                <circle cx="16" cy="16" r="2.4" fill="currentColor" />
              </svg>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 text-[10.5px] font-bold tracking-wider uppercase mb-3">
              <Sparkles className="w-3 h-3" /> Sistem Informasi Akademik
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
              {DEFAULT_PENGATURAN.nama_madrasah}
            </h1>
            <p className="text-xs sm:text-sm text-white/90 mt-2.5 leading-relaxed">
              Platform terpadu Multi-Role berbasis Supabase Auth & RBAC untuk Kepala Madrasah, Waka
              Kurikulum, Waka Kesiswaan, TU/Admin, Wali Kelas, dan Guru.
            </p>
          </div>

          <div className="mt-8 space-y-3 relative z-10">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="w-full py-2.5 px-4 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-sm border border-white/30 text-xs font-bold flex items-center justify-between transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isConfigured ? 'bg-[#34D399]' : 'bg-[#FCD34D]'
                  }`}
                />
                <span>
                  {isConfigured ? 'Terhubung ke Supabase Auth' : 'Belum Konfigurasi • Lihat Panduan'}
                </span>
              </span>
              <Database className="w-4 h-4 shrink-0" />
            </button>
            <p className="text-[11px] text-white/80 text-center">
              Tahun Ajaran {DEFAULT_PENGATURAN.tahun_ajaran} • Semester{' '}
              {DEFAULT_PENGATURAN.semester_aktif}
            </p>
          </div>
        </div>

        {/* Sisi Kanan: Form Supabase Auth */}
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
              {mode === 'login' ? 'Masuk ke Portal Akademik' : 'Reset Kata Sandi'}
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
              {mode === 'login'
                ? 'Gunakan email dan kata sandi akun madrasah yang terdaftar di Supabase Auth.'
                : 'Masukkan email terdaftar Anda untuk menerima tautan pemulihan kata sandi.'}
            </p>

            {!isConfigured && (
              <div className="mt-4 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-700 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div className="space-y-1">
                  <p className="font-bold">Variabel lingkungan Supabase belum diisi.</p>
                  <p className="leading-relaxed">
                    Salin <code className="font-mono bg-white/60 px-1 rounded">.env.example</code> ke{' '}
                    <code className="font-mono bg-white/60 px-1 rounded">.env.local</code>, lalu isi{' '}
                    <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.{' '}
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
              <div className="mt-4 p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-600 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{formError || authError}</span>
              </div>
            )}

            {mode === 'reset' && resetSent && (
              <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-600 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Silakan periksa kotak masuk (atau spam) email Anda untuk tautan reset.</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-bold mb-1.5"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Email Madrasah
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--brand)' }}
                  />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@macendekia.sch.id"
                    className="glass-input w-full pl-11 pr-4 py-3 rounded-2xl text-sm"
                  />
                </div>
              </div>

              {mode === 'login' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-bold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setFormError(null);
                        setResetSent(false);
                      }}
                      className="text-[11px] font-bold hover:underline cursor-pointer"
                      style={{ color: 'var(--brand)' }}
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--brand)' }}
                    />
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="glass-input w-full pl-11 pr-11 py-3 rounded-2xl text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="p-1 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="btn-brand w-full py-3.5 rounded-full text-sm font-bold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting
                  ? 'Memproses...'
                  : mode === 'login'
                    ? 'Masuk Sekarang'
                    : 'Kirim Tautan Reset'}
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFormError(null);
                  }}
                  className="w-full py-2 text-xs font-bold hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Kembali ke halaman masuk
                </button>
              )}
            </form>
          </div>

          {isDemoMode && (
            <div className="mt-5 p-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 space-y-2.5">
              <div className="text-xs font-extrabold text-cyan-700">
                Mode Demo Lokal Aktif (localStorage)
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                Karena kredensial Supabase belum diisi, Anda dapat mencoba seluruh 6 peran (termasuk akun
                multi-role Guru + Waka / Wali Kelas) secara lokal:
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
                      className="glass-pill px-3 py-2 rounded-xl text-left hover:brightness-95 transition cursor-pointer"
                    >
                      <div className="text-[11.5px] font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                        {dp.nama}
                      </div>
                      <div className="text-[10px] font-semibold truncate" style={{ color: 'var(--brand)' }}>
                        {rList.map((r) => ROLE_META[r].label).join(' + ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div
            className="mt-6 pt-5 border-t"
            style={{ borderColor: 'var(--row-divider)' }}
          >
            <div
              className="flex items-center gap-1.5 text-xs font-extrabold mb-2.5"
              style={{ color: 'var(--ink)' }}
            >
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--brand)' }} />
              <span>Hak Akses Otomatis Berbasis Role (RBAC & RLS)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(ROLE_META) as Array<keyof typeof ROLE_META>).map((roleKey) => (
                <span
                  key={roleKey}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-white/40 ${ROLE_META[roleKey].color}`}
                >
                  {ROLE_META[roleKey].label}
                </span>
              ))}
            </div>
            <p className="text-[11px] mt-2 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Peran pengguna diambil langsung dari tabel <code className="font-mono">public.pengguna</code>{' '}
              dan ditegakkan di server database menggunakan PostgreSQL Row Level Security.
            </p>
          </div>
        </div>
      </div>

      <SetupGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
