import {
  ArrowLeftRight,
  Award,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Printer,
  RefreshCw,
  School,
  Settings,
  UserCheck,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import {
  getCombinedMenus,
  MENU_DEFS,
  MENU_GROUPS,
  ROLE_META,
  type MenuDef,
} from '../../lib/constants';
import { getProfileDisplayName } from '../../lib/profileHelpers';
import type { MenuKey, RoleKey } from '../../types/database';
import { MadrasahLogo } from '../ui/MadrasahLogo';
import { UserAvatar } from '../ui/UserAvatar';

const ICON_MAP: Record<MenuDef['icon'], LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  users: Users,
  'graduation-cap': GraduationCap,
  school: School,
  'calendar-days': CalendarDays,
  'clipboard-check': ClipboardCheck,
  'book-open': BookOpen,
  'user-check': UserCheck,
  'file-spreadsheet': FileSpreadsheet,
  award: Award,
  megaphone: Megaphone,
  printer: Printer,
  'user-cog': UserCog,
  settings: Settings,
};

const ICON_ACCENTS: Record<MenuKey, string> = {
  dashboard: '#8B5CF6',
  siswa: '#6366F1',
  guru: '#F43F5E',
  jadwal: '#06B6D4',
  absensi: '#10B981',
  jurnal: '#8B5CF6',
  absensi_guru: '#0EA5E9',
  nilai: '#A855F7',
  kelas: '#F59E0B',
  kesiswaan: '#EC4899',
  pengumuman: '#3B82F6',
  rekap: '#0EA5E9',
  pengguna: '#8B5CF6',
  pengaturan: '#14B8A6',
};

interface SidebarProps {
  activePage: MenuKey;
  open: boolean;
  onClose: () => void;
  onNavigate: (page: MenuKey) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export function Sidebar({
  activePage,
  open,
  onClose,
  onNavigate,
  onOpenProfile,
  onLogout,
}: SidebarProps) {
  const {
    profile,
    effectiveRole,
    effectiveRoles,
    canSwitchRolePreview,
    isPreviewingRole,
    isDemoMode,
    setViewRole,
    isConfigured,
  } = useAuth();
  const { data, scopedSiswa, getAbsensiStats, refreshAll, isFetching } = useData();

  if (!profile || !effectiveRole) return null;

  const meta = ROLE_META[effectiveRole];
  const allowedMenus = new Set(getCombinedMenus(effectiveRoles));
  const absStats = getAbsensiStats(scopedSiswa);
  const displayName = getProfileDisplayName(profile);
  const roleLabelSummary =
    effectiveRoles.length > 1
      ? `${meta.label} +${effectiveRoles.length - 1}`
      : meta.label;

  return (
    <aside
      id="sidebar"
      className={`glass-sidebar fixed top-3 left-3 bottom-3 w-[272px] rounded-3xl z-50 flex flex-col justify-between p-4 transition-transform duration-300 overflow-y-auto no-print ${
        open ? 'translate-x-0' : '-translate-x-[120%]'
      } lg:translate-x-0`}
    >
      <div className="space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Menu"
          className="lg:hidden absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/25 hover:bg-white/40 cursor-pointer"
          style={{ color: 'var(--sidebar-text)' }}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Brand Header */}
        <div className="flex items-center gap-3 px-1.5 pt-1">
          <MadrasahLogo
            logoUrl={data.pengaturan.logo_url}
            alt={`Logo ${data.pengaturan.nama_madrasah}`}
            sizeClass="w-10 h-10"
            roundedClass="rounded-2xl"
            variant="brand"
          />
          <div className="min-w-0">
            <div
              className="text-[15px] font-extrabold tracking-tight leading-tight"
              style={{ color: 'var(--sidebar-text)' }}
            >
              SIAKAD MA
            </div>
            <div
              className="text-[11px] font-semibold truncate"
              style={{ color: 'var(--sidebar-muted)' }}
            >
              {data.pengaturan.nama_madrasah.replace(/^MA\s+/i, '') || 'Nurul Islam Tengaran'}
            </div>
          </div>
        </div>

        {/* Mini Profile Card (klik untuk Ubah Profil, sinkron foto & nama saat ganti role) */}
        <button
          type="button"
          onClick={onOpenProfile}
          title="Klik untuk membuka Ubah Profil"
          className="w-full flex items-center gap-3 p-2.5 rounded-2xl border text-left hover:brightness-105 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          style={{
            background: 'rgba(255,255,255,0.16)',
            borderColor: 'rgba(255,255,255,0.28)',
          }}
        >
          <div className="relative shrink-0">
            <UserAvatar
              src={profile.avatar_url}
              name={displayName}
              role={effectiveRole}
              sizePx={40}
              sizeClass="w-10 h-10"
              textClass="text-xs"
            />
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                isConfigured ? 'bg-[#10B981]' : isDemoMode ? 'bg-[#06B6D4]' : 'bg-[#F59E0B]'
              }`}
              title={
                isConfigured
                  ? 'Terhubung Supabase'
                  : isDemoMode
                    ? 'Mode Demo Lokal (localStorage)'
                    : 'Belum dikonfigurasi'
              }
            />
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[12.5px] font-extrabold truncate leading-tight"
              style={{ color: 'var(--sidebar-text)' }}
              title={displayName}
            >
              {displayName}
            </div>
            <div
              className="text-[10.5px] font-semibold truncate mt-0.5"
              style={{ color: 'var(--sidebar-muted)' }}
              title={effectiveRoles.map((r) => ROLE_META[r].label).join(' + ')}
            >
              {roleLabelSummary} • TA {data.pengaturan.tahun_ajaran}
            </div>
          </div>
        </button>

        {/* Navigasi Berjenjang (MAIN, AKADEMIK, KESISWAAN, LAPORAN) */}
        <nav className="space-y-3.5" aria-label="Menu utama">
          {MENU_GROUPS.map((group) => {
            const visibleItems = group.items.filter((k) => allowedMenus.has(k));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label} className="space-y-1">
                <div
                  className="px-3 text-[10px] font-extrabold tracking-[0.12em] uppercase"
                  style={{ color: 'var(--sidebar-muted)' }}
                >
                  {group.label}
                </div>
                {visibleItems.map((key) => {
                  const def = MENU_DEFS[key];
                  const Icon = ICON_MAP[def.icon];
                  let label = def.label;
                  if (effectiveRole === 'wali_kelas' && key === 'siswa') {
                    label = 'Siswa Kelas Binaan';
                  }
                  if (effectiveRole === 'kepsek' && key === 'siswa') {
                    label = 'Monitoring Siswa';
                  }
                  if (effectiveRole === 'kepsek' && key === 'guru') {
                    label = 'Monitoring Guru';
                  }
                  if (
                    key === 'jadwal' &&
                    (effectiveRole === 'guru' ||
                      effectiveRole === 'wali_kelas' ||
                      effectiveRole === 'waka_kesiswaan')
                  ) {
                    label = 'Jadwal Saya';
                  }

                  const isActive = activePage === key;
                  const showBadge = def.hasBadge && absStats.nonHadir > 0;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onNavigate(key)}
                      className={`nav-btn ${
                        isActive ? 'active' : ''
                      } w-full flex items-center justify-between px-3 py-2 rounded-2xl text-[12.5px] font-semibold transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors"
                          style={{
                            background: isActive
                              ? `${ICON_ACCENTS[key]}22`
                              : 'rgba(255,255,255,0.12)',
                            color: isActive ? ICON_ACCENTS[key] : 'currentColor',
                          }}
                        >
                          <Icon className="w-[15px] h-[15px]" aria-hidden="true" />
                        </span>
                        <span className="truncate">{label}</span>
                      </span>
                      {showBadge && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 tabular-nums shadow-sm">
                          {absStats.nonHadir}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bawah: Switch Peran Cepat (Admin), Sinkron & Logout */}
      <div className="mt-4 pt-3.5 border-t border-white/20 space-y-2">
        {canSwitchRolePreview ? (
          <div
            className="rounded-2xl px-3 py-2 border flex items-center gap-2 focus-within:ring-2 focus-within:ring-white/60"
            style={{
              background: 'rgba(255,255,255,0.14)',
              borderColor: isPreviewingRole ? '#F59E0B' : 'rgba(255,255,255,0.24)',
            }}
          >
            <ArrowLeftRight
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: isPreviewingRole ? '#F59E0B' : 'var(--sidebar-muted)' }}
              aria-hidden="true"
            />
            <label htmlFor="role-preview-select" className="sr-only">
              Ganti Role Pratinjau
            </label>
            <select
              id="role-preview-select"
              value={effectiveRole}
              onChange={(e) => setViewRole(e.target.value as RoleKey)}
              className="w-full bg-transparent text-[11.5px] font-bold outline-none cursor-pointer"
              style={{ color: 'var(--sidebar-text)' }}
              title="Pratinjau tampilan & profil peran (izin server tetap dibatasi RLS)"
            >
              {(Object.keys(ROLE_META) as RoleKey[]).map((rk) => (
                <option key={rk} value={rk} className="text-slate-900 bg-white">
                  Role: {ROLE_META[rk].label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div
            className="px-3 py-2 rounded-2xl text-[11px] font-bold text-center border"
            style={{
              background: 'rgba(255,255,255,0.12)',
              borderColor: 'rgba(255,255,255,0.2)',
              color: 'var(--sidebar-text)',
            }}
          >
            Akses: {ROLE_META[profile.role].label}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={isFetching}
            className="py-2 px-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            style={{ color: 'var(--sidebar-text)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Sinkron</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="py-2 px-2.5 rounded-2xl bg-gradient-to-r from-[#F43F5E] to-[#FB7185] hover:brightness-105 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
