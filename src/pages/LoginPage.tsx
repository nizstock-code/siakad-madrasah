import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_PENGATURAN, ROLE_META } from '../lib/constants';
import { SetupGuideModal } from '../components/ui/SetupGuideModal';

export function LoginPage() {
  const { signIn, resetPassword, isConfigured, authError } = useAuth();
  const { showToast } = useToast();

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
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[#F3F4FA] relative overflow-hidden">
      <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#AA97F3]/25 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-[#F8846D]/20 blur-3xl pointer-events-none" />

      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 soft-card overflow-hidden relative z-10 fade-in">
        {/* Sisi Kiri: Branding */}
        <div className="lg:col-span-5 sidebar-gradient p-7 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -bottom-12 w-48 h-48 rounded-full bg-white/10 pointer-events-none" />
          <div className="relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-white/95 text-[#7E67DF] flex items-center justify-center shadow-lg mb-5">
              <GraduationCap className="w-8 h-8" />
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-[11px] font-bold tracking-wider uppercase mb-3">
              Sistem Informasi Akademik
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              {DEFAULT_PENGATURAN.nama_madrasah}
            </h1>
            <p className="text-xs sm:text-sm text-white/85 mt-2 leading-relaxed">
              Platform terpadu Multi-Role berbasis Supabase Auth & RBAC untuk Kepala Madrasah, Waka
              Kurikulum, Waka Kesiswaan, TU/Admin, Wali Kelas, dan Guru.
            </p>
          </div>

          <div className="mt-8 space-y-3 relative z-10">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="w-full py-2.5 px-4 rounded-2xl bg-white/20 hover:bg-white/30 text-xs font-bold flex items-center justify-between transition"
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
            <p className="text-[11px] text-white/75 text-center">
              Tahun Ajaran {DEFAULT_PENGATURAN.tahun_ajaran} • Semester{' '}
              {DEFAULT_PENGATURAN.semester_aktif}
            </p>
          </div>
        </div>

        {/* Sisi Kanan: Form Supabase Auth */}
        <div className="lg:col-span-7 p-7 sm:p-8 bg-white flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-[#23213D]">
              {mode === 'login' ? 'Masuk ke Portal Akademik' : 'Reset Kata Sandi'}
            </h2>
            <p className="text-xs text-[#6E6D86] mt-1">
              {mode === 'login'
                ? 'Gunakan email dan kata sandi akun madrasah yang terdaftar di Supabase Auth.'
                : 'Masukkan email terdaftar Anda untuk menerima tautan pemulihan kata sandi.'}
            </p>

            {!isConfigured && (
              <div className="mt-4 p-3.5 rounded-2xl bg-[#FFF5D9] border border-[#F4BA41]/40 text-xs text-[#92400E] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                <div className="space-y-1">
                  <p className="font-bold">Variabel lingkungan Supabase belum diisi.</p>
                  <p className="leading-relaxed">
                    Salin <code className="font-mono bg-white/70 px-1 rounded">.env.example</code> ke{' '}
                    <code className="font-mono bg-white/70 px-1 rounded">.env.local</code>, lalu isi{' '}
                    <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.{' '}
                    <button
                      type="button"
                      onClick={() => setGuideOpen(true)}
                      className="underline font-bold"
                    >
                      Lihat panduan
                    </button>
                  </p>
                </div>
              </div>
            )}

            {(formError || authError) && (
              <div className="mt-4 p-3.5 rounded-2xl bg-[#FFEBE5] border border-[#F8846D]/40 text-xs text-[#9A3412] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E05A40]" />
                <span className="leading-relaxed">{formError || authError}</span>
              </div>
            )}

            {mode === 'reset' && resetSent && (
              <div className="mt-4 p-3.5 rounded-2xl bg-[#E6FAF2] border border-[#34D399]/40 text-xs text-[#065F46] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
                <span>Silakan periksa kotak masuk (atau spam) email Anda untuk tautan reset.</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-bold text-[#6E6D86] mb-1">
                  Email Madrasah
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#846EDE] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@macendekia.sch.id"
                    className="w-full pl-11 pr-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none focus:ring-2 focus:ring-[#846EDE]/40"
                  />
                </div>
              </div>

              {mode === 'login' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="block text-xs font-bold text-[#6E6D86]">
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setFormError(null);
                        setResetSent(false);
                      }}
                      className="text-[11px] font-bold text-[#6D58C8] hover:underline"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#846EDE] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-11 pr-11 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none focus:ring-2 focus:ring-[#846EDE]/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="p-1 text-[#6E6D86] hover:text-[#23213D] absolute right-3 top-1/2 -translate-y-1/2"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="w-full py-3 rounded-full bg-[#846EDE] hover:bg-[#6E56CC] text-white text-sm font-bold shadow-md shadow-[#846EDE]/30 transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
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
                  className="w-full py-2 text-xs font-bold text-[#6E6D86] hover:text-[#23213D]"
                >
                  Kembali ke halaman masuk
                </button>
              )}
            </form>
          </div>

          {/* Ringkasan 6 Role yang Didukung */}
          <div className="mt-6 pt-5 border-t border-[#F0F0F7]">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#23213D] mb-2.5">
              <ShieldCheck className="w-4 h-4 text-[#846EDE]" />
              <span>Hak Akses Otomatis Berbasis Role (RBAC & RLS)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(ROLE_META) as Array<keyof typeof ROLE_META>).map((roleKey) => (
                <span
                  key={roleKey}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${ROLE_META[roleKey].color}`}
                >
                  {ROLE_META[roleKey].label}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-[#6E6D86] mt-2 leading-relaxed">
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
