import { Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

interface MobileHeaderProps {
  onOpenMenu: () => void;
}

export function MobileHeader({ onOpenMenu }: MobileHeaderProps) {
  const { profile, isConfigured } = useAuth();
  const { data } = useData();
  const initial = (profile?.nama || 'U').charAt(0).toUpperCase();

  return (
    <header className="lg:hidden fixed top-0 left-0 right-0 z-30 bg-white/90 backdrop-blur-md border-b border-indigo-100 px-4 py-3 flex items-center justify-between no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka Menu"
          className="p-2 rounded-xl bg-[#EFEAFF] text-[#6D58C8] active:scale-95 transition shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="font-bold text-sm text-[#23213D] leading-tight truncate">
            {data.pengaturan.nama_madrasah}
          </div>
          <div
            className={`text-[11px] font-bold flex items-center gap-1 mt-0.5 ${
              isConfigured ? 'text-[#10B981]' : 'text-[#D97706]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${isConfigured ? 'bg-[#10B981]' : 'bg-[#F59E0B]'}`}
            />
            {isConfigured ? 'Supabase Auth Aktif' : 'Belum Konfigurasi'}
          </div>
        </div>
      </div>
      <div className="w-9 h-9 rounded-full sidebar-gradient text-white font-bold flex items-center justify-center text-sm shadow-sm shrink-0">
        {initial}
      </div>
    </header>
  );
}
