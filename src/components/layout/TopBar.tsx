import { useMemo } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  RotateCcw,
  Settings,
  UserCheck,
  UserCog,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { ROLE_GREETINGS, ROLE_META } from '../../lib/constants';
import { formatTanggalIndo } from '../../lib/format';
import { getProfileDisplayName } from '../../lib/profileHelpers';
import type { MenuKey, RoleKey } from '../../types/database';
import { UserAvatar } from '../ui/UserAvatar';

interface TopBarProps {
  activePage: MenuKey;
  onNavigate: (page: MenuKey) => void;
  onOpenProfile?: () => void;
}

interface QuickActionDef {
  label: string;
  target: MenuKey;
  icon: LucideIcon;
  primary?: boolean;
}

const ROLE_QUICK_ACTIONS: Record<RoleKey, [QuickActionDef, QuickActionDef]> = {
  guru: [
    { label: 'Isi Jurnal Hari Ini', target: 'jurnal', icon: BookOpen, primary: true },
    { label: 'Jadwal Saya', target: 'jadwal', icon: CalendarDays },
  ],
  wali_kelas: [
    { label: 'Isi Jurnal Hari Ini', target: 'jurnal', icon: BookOpen, primary: true },
    { label: 'Absensi Kelas Binaan', target: 'absensi', icon: ClipboardCheck },
  ],
  waka_kurikulum: [
    { label: 'Kelola Jadwal', target: 'jadwal', icon: CalendarDays, primary: true },
    { label: 'Isi Jurnal', target: 'jurnal', icon: BookOpen },
  ],
  waka_kesiswaan: [
    { label: 'Pantau Absensi & Poin', target: 'kesiswaan', icon: Award, primary: true },
    { label: 'Isi Jurnal', target: 'jurnal', icon: BookOpen },
  ],
  kepsek: [
    { label: 'Pantau Jurnal Hari Ini', target: 'jurnal', icon: BookOpen, primary: true },
    { label: 'Rekap Kehadiran', target: 'absensi_guru', icon: UserCheck },
  ],
  admin: [
    { label: 'Manajemen Pengguna', target: 'pengguna', icon: UserCog, primary: true },
    { label: 'Pengaturan Madrasah', target: 'pengaturan', icon: Settings },
  ],
};

export function TopBar({ activePage, onNavigate, onOpenProfile }: TopBarProps) {
  const {
    profile,
    effectiveRole,
    effectiveRoles,
    hasMenu,
    isPreviewingRole,
    setViewRole,
  } = useAuth();
  const { data, todayISO } = useData();

  const shortDate = useMemo(() => {
    const d = new Date(`${todayISO}T12:00:00+07:00`);
    const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    return `${days[d.getDay()]}, ${formatTanggalIndo(todayISO)}`;
  }, [todayISO]);

  if (!profile || !effectiveRole) return null;

  const fullDisplayName = getProfileDisplayName(profile);
  const greeting = ROLE_GREETINGS[effectiveRole] ?? ROLE_GREETINGS.guru;
  const quickActions = ROLE_QUICK_ACTIONS[effectiveRole] ?? ROLE_QUICK_ACTIONS.guru;

  return (
    <section
      aria-label="Sambutan Dashboard"
      className="glass-topbar rounded-[24px] sm:rounded-[28px] px-4 sm:px-6 py-4 sm:py-5 no-print relative z-10"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Kiri: Avatar + Sapaan Profesional Dinamis sesuai Role Aktif */}
        <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onOpenProfile}
            disabled={!onOpenProfile}
            aria-label="Ubah foto dan profil pengguna"
            title="Klik untuk ubah profil"
            className="shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2 cursor-pointer disabled:cursor-default group"
          >
            <UserAvatar
              src={profile.avatar_url}
              name={fullDisplayName}
              role={effectiveRole}
              sizePx={56}
              sizeClass="w-12 h-12 sm:w-14 sm:h-14"
              textClass="text-base sm:text-lg"
              roundedClass="rounded-2xl"
              className="group-hover:brightness-105 transition"
            />
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {effectiveRoles.map((rk) => (
                <span
                  key={rk}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${ROLE_META[rk].color}`}
                >
                  {ROLE_META[rk].label}
                  {rk === 'wali_kelas' && profile.kelas_binaan ? ` ${profile.kelas_binaan}` : ''}
                </span>
              ))}
              {isPreviewingRole && (
                <button
                  type="button"
                  onClick={() => setViewRole(null)}
                  className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FFF5D9] text-[#B45309] border border-[#F59E0B]/30 hover:brightness-95 transition inline-flex items-center gap-1 cursor-pointer"
                  title="Klik untuk kembali ke tampilan Admin / TU"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Pratinjau Role • Reset</span>
                </button>
              )}
            </div>

            <h1
              className="text-lg sm:text-[22px] font-extrabold tracking-tight leading-snug"
              style={{ color: 'var(--ink)' }}
            >
              {greeting.prefix}, {fullDisplayName}
            </h1>

            <p
              className="text-xs sm:text-[13.5px] leading-relaxed max-w-2xl"
              style={{ color: 'var(--ink-muted)' }}
            >
              {greeting.subtitle}
            </p>

            <div
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] font-semibold"
              style={{ color: 'var(--ink-soft)' }}
            >
              <span>{data.pengaturan.nama_madrasah}</span>
              <span aria-hidden="true">•</span>
              <span>
                Semester {data.pengaturan.semester_aktif} • TA {data.pengaturan.tahun_ajaran}
              </span>
              <span className="lg:hidden inline-flex items-center gap-1 tabular-nums">
                <span aria-hidden="true">•</span>
                <Calendar className="w-3 h-3" aria-hidden="true" />
                {shortDate}
              </span>
              {profile.mapel_ampu && effectiveRole !== 'admin' && effectiveRole !== 'kepsek' && (
                <>
                  <span aria-hidden="true">•</span>
                  <span>Ampu: {profile.mapel_ampu}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Kanan: Tombol Aksi Cepat Dinamis sesuai Role Aktif */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {quickActions.map((action) => {
            if (!hasMenu(action.target) || activePage === action.target) return null;
            const Icon = action.icon;
            return action.primary ? (
              <button
                key={action.label}
                type="button"
                onClick={() => onNavigate(action.target)}
                className="btn-brand h-10 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{action.label}</span>
              </button>
            ) : (
              <button
                key={action.label}
                type="button"
                onClick={() => onNavigate(action.target)}
                className="glass-pill h-10 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 hover:brightness-105 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              >
                <Icon className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
