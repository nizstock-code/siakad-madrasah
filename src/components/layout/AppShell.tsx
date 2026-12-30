import { useState, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import type { MenuKey } from '../../types/database';
import { ProfileModal } from '../ui/ProfileModal';
import { AppHeader } from './AppHeader';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

interface AppShellProps {
  activePage: MenuKey;
  onNavigate: (page: MenuKey) => void;
  children: ReactNode;
}

export function AppShell({ activePage, onNavigate, children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const { signOut } = useAuth();
  const { lastError, refreshAll, isFetching } = useData();

  const handleNavigate = (page: MenuKey) => {
    setSidebarOpen(false);
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProfile = () => {
    setSidebarOpen(false);
    setProfileModalOpen(true);
  };

  return (
    <div className="relative min-h-screen">
      {/* Latar Bokeh Cair Dinamis */}
      <div className="liquid-bg-orbs no-print" aria-hidden="true">
        <div className="liquid-orb liquid-orb-1" />
        <div className="liquid-orb liquid-orb-2" />
        <div className="liquid-orb liquid-orb-3" />
      </div>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-[#0f172a]/35 backdrop-blur-[3px] z-40 lg:hidden no-print"
        />
      )}

      <Sidebar
        activePage={activePage}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNavigate={handleNavigate}
        onOpenProfile={handleOpenProfile}
        onLogout={() => void signOut()}
      />

      <div
        id="mainWrapper"
        className="relative z-10 lg:ml-[296px] min-h-screen pt-[72px] lg:pt-3.5 px-3.5 sm:px-5 lg:pr-5 pb-10"
      >
        {/* Bar Header Atas Tunggal (Notifikasi, Ganti Tema, dan Dropdown Profil) */}
        <div className="max-w-[1440px] mx-auto lg:mb-4">
          <AppHeader
            activePage={activePage}
            onOpenMenu={() => setSidebarOpen(true)}
            onNavigate={handleNavigate}
            onOpenProfile={handleOpenProfile}
            onLogout={() => void signOut()}
          />
        </div>

        <main className="max-w-[1440px] mx-auto space-y-5 fade-in">
          {activePage === 'dashboard' && (
            <TopBar
              activePage={activePage}
              onNavigate={handleNavigate}
              onOpenProfile={handleOpenProfile}
            />
          )}

          {lastError && (
            <div className="glass-card rounded-2xl border-[#F43F5E]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#E11D48] no-print">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="break-words leading-relaxed">{lastError}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={isFetching}
                className="px-3.5 py-1.5 rounded-full glass-pill text-[#E11D48] font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center shadow-sm cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
                Coba Lagi
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      <ProfileModal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
    </div>
  );
}
