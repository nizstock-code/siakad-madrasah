import {
  Award,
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
  UserCog,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { MENU_DEFS, ROLE_META, type MenuDef } from '../../lib/constants';
import type { MenuKey } from '../../types/database';

const ICON_MAP: Record<MenuDef['icon'], LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  users: Users,
  'graduation-cap': GraduationCap,
  school: School,
  'calendar-days': CalendarDays,
  'clipboard-check': ClipboardCheck,
  'file-spreadsheet': FileSpreadsheet,
  award: Award,
  megaphone: Megaphone,
  printer: Printer,
  'user-cog': UserCog,
  settings: Settings,
};

interface SidebarProps {
  activePage: MenuKey;
  open: boolean;
  onClose: () => void;
  onNavigate: (page: MenuKey) => void;
  onLogout: () => void;
}

export function Sidebar({ activePage, open, onClose, onNavigate, onLogout }: SidebarProps) {
  const { profile, isConfigured } = useAuth();
  const { scopedSiswa, getAbsensiStats, refreshAll, isFetching } = useData();

  if (!profile) return null;

  const meta = ROLE_META[profile.role];
  const initial = (profile.nama || 'U').charAt(0).toUpperCase();
  const absStats = getAbsensiStats(scopedSiswa);

  return (
    <aside
      id="sidebar"
      className={`fixed top-3 left-3 bottom-3 w-[274px] rounded-3xl sidebar-gradient shadow-[var(--shadow-sidebar)] z-50 flex flex-col justify-between p-5 text-white transition-transform duration-300 overflow-y-auto no-print ${
        open ? 'translate-x-0' : '-translate-x-[120%]'
      } lg:translate-x-0`}
    >
      <div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Menu"
          className="lg:hidden absolute top-4 right-4 p-1.5 rounded-full bg-white/20 text-white hover:bg-white/30"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Profil Pengguna & Role Aktif */}
        <div className="flex flex-col items-center text-center pt-1 pb-4 border-b border-white/15 mb-3">
          <div className="relative mb-2">
            <div className="w-[62px] h-[62px] rounded-full bg-white shadow-md flex items-center justify-center text-[#7E67DF] font-extrabold text-xl">
              {initial}
            </div>
            <span
              className={`absolute bottom-0 right-0 w-4 h-4 ${
                isConfigured ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
              } border-[3px] border-[#9984EB] rounded-full`}
              title={isConfigured ? 'Terhubung Supabase' : 'Belum dikonfigurasi'}
            />
          </div>
          <h2 className="font-bold text-[14.5px] tracking-tight leading-snug line-clamp-1">
            {profile.nama}
          </h2>
          <span className="mt-1 px-2.5 py-0.5 rounded-full bg-white/25 text-[10.5px] font-bold tracking-wide">
            {meta.label}
          </span>
          {profile.role === 'wali_kelas' && profile.kelas_binaan && (
            <div className="text-[10.5px] text-white/85 mt-1">
              Binaan: {profile.kelas_binaan}
              {profile.mapel_ampu ? ` • ${profile.mapel_ampu}` : ''}
            </div>
          )}
          {profile.role === 'guru' && profile.mapel_ampu && (
            <div className="text-[10.5px] text-white/85 mt-1">Mapel: {profile.mapel_ampu}</div>
          )}

          <div className="mt-2.5 px-3 py-1 rounded-full bg-white/15 text-[10.5px] font-bold flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${isConfigured ? 'bg-[#34D399]' : 'bg-[#FCD34D]'}`}
            />
            <span>{isConfigured ? 'Terhubung Supabase' : 'Belum Konfigurasi'}</span>
          </div>
        </div>

        {/* Navigasi Dinamis Berdasarkan Role */}
        <nav className="space-y-1" aria-label="Menu utama">
          {meta.menus.map((key) => {
            const def = MENU_DEFS[key];
            const Icon = ICON_MAP[def.icon];
            let label = def.label;
            if (profile.role === 'wali_kelas' && key === 'siswa') label = 'Siswa Kelas Binaan';
            if (profile.role === 'kepsek' && key === 'siswa') label = 'Monitoring Siswa';
            if (profile.role === 'kepsek' && key === 'guru') label = 'Monitoring Guru';

            const isActive = activePage === key;
            const showBadge = def.hasBadge && absStats.nonHadir > 0;

            return (
              <button
                key={key}
                type="button"
                onClick={() => onNavigate(key)}
                className={`nav-btn ${
                  isActive ? 'active' : ''
                } w-full flex items-center justify-between px-4 py-2.5 rounded-full text-[13px] font-medium transition-all text-left`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {showBadge && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F8846D] text-white text-[10.5px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {absStats.nonHadir}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Aksi Bawah: Sinkronisasi & Logout */}
      <div className="mt-5 pt-4 border-t border-white/15 space-y-2">
        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={isFetching}
          className="w-full py-2.5 px-3 rounded-2xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold flex items-center justify-center gap-2 transition disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Sinkronkan Data
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2.5 px-3 rounded-2xl bg-[#F8846D] hover:bg-[#EE6E55] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md transition"
        >
          <LogOut className="w-3.5 h-3.5" /> Keluar (Logout)
        </button>
      </div>
    </aside>
  );
}
