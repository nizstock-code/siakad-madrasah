import { Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { ThemeSwitcher } from '../ui/ThemeSwitcher';
import { MadrasahLogo } from '../ui/MadrasahLogo';

interface MobileHeaderProps {
  onOpenMenu: () => void;
}

export function MobileHeader({ onOpenMenu }: MobileHeaderProps) {
  const { profile, isConfigured } = useAuth();
  const { data } = useData();
  const initial = (profile?.nama || 'U').charAt(0).toUpperCase();

  return (
    <header className="lg:hidden fixed top-0 left-0 right-0 z-30 glass-topbar border-b border-[var(--surface-border)] px-3.5 py-2.5 flex items-center justify-between gap-2 no-print">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka Menu"
          className="p-2 rounded-xl glass-pill active:scale-95 transition shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" style={{ color: 'var(--brand)' }} />
        </button>
        <MadrasahLogo
          logoUrl={data.pengaturan.logo_url}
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
              isConfigured ? 'text-[#10B981]' : 'text-[#F59E0B]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isConfigured ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
              }`}
            />
            {isConfigured ? 'Supabase Aktif' : 'Belum Konfigurasi'}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <ThemeSwitcher variant="header" />
        <div
          className="w-9 h-9 rounded-full text-white font-extrabold flex items-center justify-center text-sm shadow-md shrink-0"
          style={{
            background: 'linear-gradient(135deg, #a78bfa 0%, #22d3ee 100%)',
          }}
        >
          {initial}
        </div>
      </div>
    </header>
  );
}
