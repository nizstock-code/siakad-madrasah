import { useState, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import type { MenuKey } from '../../types/database';
import { MobileHeader } from './MobileHeader';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  activePage: MenuKey;
  onNavigate: (page: MenuKey) => void;
  children: ReactNode;
}

export function AppShell({ activePage, onNavigate, children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { signOut } = useAuth();
  const { lastError, refreshAll, isFetching } = useData();

  const handleNavigate = (page: MenuKey) => {
    setSidebarOpen(false);
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      <MobileHeader onOpenMenu={() => setSidebarOpen(true)} />

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-[#23213D]/35 backdrop-blur-[2px] z-40 lg:hidden no-print"
        />
      )}

      <Sidebar
        activePage={activePage}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNavigate={handleNavigate}
        onLogout={() => void signOut()}
      />

      <div
        id="mainWrapper"
        className="lg:ml-[298px] min-h-screen pt-[74px] lg:pt-4 px-4 sm:px-6 lg:pr-6 pb-10"
      >
        <main className="max-w-[1380px] mx-auto space-y-6 fade-in">
          {lastError && (
            <div className="rounded-2xl bg-[#FFEBE5] border border-[#F8846D]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#9A3412] no-print">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-[#E05A40] shrink-0 mt-0.5" />
                <span className="break-words leading-relaxed">{lastError}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={isFetching}
                className="px-3.5 py-1.5 rounded-full bg-white text-[#E05A40] font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                Coba Lagi
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
