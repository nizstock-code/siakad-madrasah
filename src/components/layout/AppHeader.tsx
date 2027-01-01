import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  ChevronDown,
  LogOut,
  Megaphone,
  Menu,
  RotateCcw,
  UserPen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { MENU_DEFS, ROLE_META } from '../../lib/constants';
import { formatTanggalIndo } from '../../lib/format';
import { getProfileDisplayName } from '../../lib/profileHelpers';
import type { MenuKey } from '../../types/database';
import { MadrasahLogo } from '../ui/MadrasahLogo';
import { ThemeSwitcher } from '../ui/ThemeSwitcher';
import { UserAvatar } from '../ui/UserAvatar';

interface AppHeaderProps {
  activePage: MenuKey;
  onOpenMenu: () => void;
  onNavigate: (page: MenuKey) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export function AppHeader({
  activePage,
  onOpenMenu,
  onNavigate,
  onOpenProfile,
  onLogout,
}: AppHeaderProps) {
  const {
    profile,
    effectiveRole,
    effectiveRoles,
    isPreviewingRole,
    isConfigured,
    isDemoMode,
    hasMenu,
    setViewRole,
  } = useAuth();
  const { data, scopedSiswa, todayISO, getAbsensiStats } = useData();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const absStats = useMemo(
    () => getAbsensiStats(scopedSiswa, todayISO),
    [getAbsensiStats, scopedSiswa, todayISO]
  );

  const notifCount = Math.min(99, data.pengumuman.length + (absStats.nonHadir > 0 ? 1 : 0));

  const shortDate = useMemo(() => {
    const d = new Date(`${todayISO}T12:00:00+07:00`);
    const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    return `${days[d.getDay()]}, ${formatTanggalIndo(todayISO)}`;
  }, [todayISO]);

  if (!profile || !effectiveRole) return null;

  const displayName = getProfileDisplayName(profile);
  const primaryRoleMeta = ROLE_META[effectiveRole];
  const roleSummary =
    effectiveRoles.length > 1
      ? effectiveRoles.map((r) => ROLE_META[r].label).join(' • ')
      : effectiveRole === 'wali_kelas' && profile.kelas_binaan
        ? `${primaryRoleMeta.label} ${profile.kelas_binaan}`
        : primaryRoleMeta.label;

  const activePageTitle = MENU_DEFS[activePage]?.label ?? 'Dashboard';

  const go = (page: MenuKey) => {
    setNotifOpen(false);
    setProfileMenuOpen(false);
    if (hasMenu(page)) onNavigate(page);
  };

  return (
    <header className="fixed top-0 left-0 right-0 lg:sticky lg:top-3 lg:left-auto lg:right-auto z-30 glass-topbar border-b lg:border lg:rounded-[24px] px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-2.5 no-print">
      {/* Kiri — Mobile: Hamburger + Logo Madrasah | Desktop: Konteks Halaman & Tahun Ajaran */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka Menu Navigasi"
          className="lg:hidden p-2 rounded-xl glass-pill active:scale-95 transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          <Menu className="w-5 h-5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
        </button>

        <div className="lg:hidden flex items-center gap-2.5 min-w-0">
          <MadrasahLogo
            logoUrl={data.pengaturan.logo_utama_url || data.pengaturan.logo_url}
            alt={`Logo ${data.pengaturan.nama_madrasah}`}
            sizeClass="w-8 h-8"
            roundedClass="rounded-xl"
            variant="brand"
          />
          <div className="min-w-0">
            <div
              className="font-extrabold text-sm leading-tight truncate"
              style={{ color: 'var(--ink)' }}
            >
              {data.pengaturan.nama_madrasah}
            </div>
            <div
              className={`text-[10.5px] font-bold flex items-center gap-1 mt-0.5 ${
                isConfigured ? 'text-[#10B981]' : isDemoMode ? 'text-[#06B6D4]' : 'text-[#F59E0B]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isConfigured ? 'bg-[#10B981]' : isDemoMode ? 'bg-[#06B6D4]' : 'bg-[#F59E0B]'
                }`}
              />
              <span className="truncate">
                {isConfigured ? 'Supabase Aktif' : isDemoMode ? 'Mode Demo Lokal' : 'Belum Konfigurasi'}
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Left Info */}
        <div className="hidden lg:flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div
              className="text-sm font-extrabold tracking-tight truncate"
              style={{ color: 'var(--ink)' }}
            >
              {activePageTitle}
            </div>
            <div
              className="text-[11px] font-semibold truncate"
              style={{ color: 'var(--ink-muted)' }}
            >
              {data.pengaturan.nama_madrasah} • Semester {data.pengaturan.semester_aktif} • TA{' '}
              {data.pengaturan.tahun_ajaran}
            </div>
          </div>

          <div
            className="hidden xl:flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-bold tabular-nums shrink-0 border"
            style={{
              background: 'var(--surface-subtle)',
              borderColor: 'var(--row-divider)',
              color: 'var(--ink-muted)',
            }}
          >
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} aria-hidden="true" />
            <span>{shortDate}</span>
          </div>
        </div>
      </div>

      {/* Kanan — Notifikasi (dengan badge), Ganti Tema, dan Avatar Profil (Dropdown) */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Tombol Notifikasi */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen(false);
              setNotifOpen((v) => !v);
            }}
            aria-expanded={notifOpen}
            aria-haspopup="dialog"
            aria-label={`Notifikasi (${notifCount} info)`}
            className="glass-pill w-10 h-10 rounded-full flex items-center justify-center relative hover:brightness-105 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <Bell className="w-4 h-4" style={{ color: 'var(--ink)' }} aria-hidden="true" />
            {notifCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white text-[10px] font-extrabold flex items-center justify-center shadow-md tabular-nums">
                {notifCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              role="dialog"
              aria-label="Daftar Notifikasi Madrasah"
              className="glass-popover absolute right-0 top-full mt-2.5 w-[290px] sm:w-[316px] rounded-3xl p-3.5 z-[85] space-y-2.5 fade-in"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-[var(--row-divider)]">
                <span className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                  Notifikasi Madrasah
                </span>
                <span className="text-[10.5px] font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                  {notifCount} info
                </span>
              </div>
              {absStats.nonHadir > 0 && (
                <button
                  type="button"
                  onClick={() => go('absensi')}
                  className="w-full p-2.5 rounded-2xl text-left transition hover:brightness-95 cursor-pointer"
                  style={{ background: 'rgba(244, 63, 94, 0.12)' }}
                >
                  <div className="text-xs font-bold text-[#E11D48]">
                    {absStats.nonHadir} siswa non-hadir hari ini
                  </div>
                  <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    Klik untuk memantau rekap absensi harian.
                  </div>
                </button>
              )}
              {data.pengumuman.slice(0, 3).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go('pengumuman')}
                  className="w-full p-2.5 rounded-2xl text-left hover:bg-[var(--surface-hover)] transition flex items-start gap-2 cursor-pointer"
                >
                  <Megaphone
                    className="w-3.5 h-3.5 mt-0.5 shrink-0"
                    style={{ color: 'var(--brand)' }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate" style={{ color: 'var(--ink)' }}>
                      {p.judul}
                    </div>
                    <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {p.kategori} • {formatTanggalIndo(p.tanggal)}
                    </div>
                  </div>
                </button>
              ))}
              {data.pengumuman.length === 0 && absStats.nonHadir === 0 && (
                <p className="text-xs py-3 text-center" style={{ color: 'var(--ink-muted)' }}>
                  Belum ada notifikasi baru.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Tombol Ganti Tema (HANYA di Header atas) */}
        <ThemeSwitcher variant="header" />

        {/* Tombol Avatar / Profil dengan Dropdown Menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen(false);
              setProfileMenuOpen((v) => !v);
            }}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            aria-label={`Menu profil ${displayName}`}
            className="glass-pill h-10 pl-1 pr-2 sm:pr-3 rounded-full flex items-center gap-2 hover:brightness-105 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <div className="relative shrink-0">
              <UserAvatar
                src={profile.avatar_url}
                name={displayName}
                role={effectiveRole}
                sizePx={32}
                sizeClass="w-8 h-8"
                textClass="text-[11px]"
              />
              {isPreviewingRole && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white"
                  title="Mode Pratinjau Role"
                />
              )}
            </div>
            <div className="hidden md:block text-left min-w-0 max-w-[160px]">
              <div
                className="text-xs font-extrabold truncate leading-tight"
                style={{ color: 'var(--ink)' }}
              >
                {displayName}
              </div>
              <div
                className="text-[10px] font-semibold truncate leading-tight mt-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                {primaryRoleMeta.label}
              </div>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                profileMenuOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--ink-muted)' }}
              aria-hidden="true"
            />
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              aria-label="Menu akun pengguna"
              className="glass-popover absolute right-0 top-full mt-2.5 w-[280px] sm:w-[300px] rounded-3xl p-3 z-[90] space-y-2 fade-in"
            >
              {/* a. Info singkat akun aktif */}
              <div
                className="p-3 rounded-2xl border space-y-2"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="flex items-center gap-3">
                  <UserAvatar
                    src={profile.avatar_url}
                    name={displayName}
                    role={effectiveRole}
                    sizePx={44}
                    sizeClass="w-11 h-11"
                    textClass="text-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-[13px] font-extrabold leading-snug break-words"
                      style={{ color: 'var(--ink)' }}
                    >
                      {displayName}
                    </div>
                    <div
                      className="text-[11px] font-mono truncate mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {profile.email}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${primaryRoleMeta.color}`}
                  >
                    {roleSummary}
                  </span>
                  {isPreviewingRole && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewRole(null);
                        setProfileMenuOpen(false);
                      }}
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 border border-amber-500/30 hover:brightness-95 inline-flex items-center gap-1 cursor-pointer"
                      title="Kembali ke akun Admin / TU"
                    >
                      <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                      Reset Admin
                    </button>
                  )}
                </div>
              </div>

              {/* b. Ubah Profil & c. Keluar */}
              <div className="space-y-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold flex items-center gap-2.5 hover:bg-[var(--surface-hover)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                  style={{ color: 'var(--ink)' }}
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(124, 92, 240, 0.14)', color: 'var(--brand)' }}
                  >
                    <UserPen className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold">Ubah Profil</div>
                    <div className="text-[10.5px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                      Foto profil, biodata, kontak &amp; sandi
                    </div>
                  </div>
                </button>

                <div className="border-t my-1" style={{ borderColor: 'var(--row-divider)' }} />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold flex items-center gap-2.5 text-[#E11D48] hover:bg-rose-500/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-500/12 flex items-center justify-center shrink-0">
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold">Keluar</div>
                    <div className="text-[10.5px] font-medium opacity-80">
                      Akhiri sesi masuk saat ini
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
