import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { GlobalLoader } from './components/ui/GlobalLoader';
import { ToastContainer } from './components/ui/ToastContainer';
import type { MenuKey } from './types/database';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SiswaPage } from './pages/SiswaPage';
import { GuruPage } from './pages/GuruPage';
import { KelasPage } from './pages/KelasPage';
import { WaliKelasPage } from './pages/WaliKelasPage';
import { JadwalPage } from './pages/JadwalPage';
import { AbsensiPage } from './pages/AbsensiPage';
import { JurnalPage } from './pages/JurnalPage';
import { AbsensiGuruPage } from './pages/AbsensiGuruPage';
import { NilaiPage } from './pages/NilaiPage';
import { KesiswaanPage } from './pages/KesiswaanPage';
import { PengumumanPage } from './pages/PengumumanPage';
import { RekapPage } from './pages/RekapPage';
import { PenggunaPage } from './pages/PenggunaPage';
import { PengaturanPage } from './pages/PengaturanPage';

function AuthenticatedWorkspace() {
  const { profile, effectiveRole, hasMenu } = useAuth();
  const { isFetching } = useData();
  const [activePage, setActivePage] = useState<MenuKey>('dashboard');
  const [selectedJadwalId, setSelectedJadwalId] = useState<number | null>(null);

  // Pastikan halaman aktif selalu sesuai izin role saat profil / pratinjau peran berubah
  useEffect(() => {
    if (profile && effectiveRole && !hasMenu(activePage)) {
      setActivePage('dashboard');
    }
  }, [profile, effectiveRole, activePage, hasMenu]);

  const handleNavigate = (page: MenuKey) => {
    if (!hasMenu(page)) return;
    setActivePage(page);
  };

  const handleOpenJurnalForJadwal = (jadwalId: number) => {
    setSelectedJadwalId(jadwalId);
    handleNavigate('jurnal');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={handleNavigate}
            onOpenJurnalForJadwal={handleOpenJurnalForJadwal}
          />
        );
      case 'siswa':
        return <SiswaPage />;
      case 'guru':
        return <GuruPage />;
      case 'kelas':
        return <KelasPage />;
      case 'wali_kelas':
        return <WaliKelasPage />;
      case 'jadwal':
        return <JadwalPage onSelectJadwalForJurnal={handleOpenJurnalForJadwal} />;
      case 'absensi':
        return <AbsensiPage />;
      case 'jurnal':
        return <JurnalPage initialJadwalId={selectedJadwalId} />;
      case 'absensi_guru':
        return <AbsensiGuruPage />;
      case 'nilai':
        return <NilaiPage />;
      case 'kesiswaan':
        return <KesiswaanPage />;
      case 'pengumuman':
        return <PengumumanPage />;
      case 'rekap':
        return <RekapPage />;
      case 'pengguna':
        return <PenggunaPage />;
      case 'pengaturan':
        return <PengaturanPage />;
      default:
        return <DashboardPage onNavigate={handleNavigate} />;
    }
  };

  return (
    <>
      <GlobalLoader active={isFetching} />
      <AppShell activePage={activePage} onNavigate={handleNavigate}>
        {renderPage()}
      </AppShell>
    </>
  );
}

function RootRouter() {
  const { profile, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
        <div className="liquid-bg-orbs" aria-hidden="true">
          <div className="liquid-orb liquid-orb-1" />
          <div className="liquid-orb liquid-orb-2" />
          <div className="liquid-orb liquid-orb-3" />
        </div>
        <div className="glass-card px-8 py-7 text-center space-y-3 relative z-10">
          <div className="w-12 h-12 rounded-2xl sidebar-gradient text-white flex items-center justify-center mx-auto shadow-lg animate-pulse">
            <GraduationCap className="w-6 h-6" />
          </div>
          <p className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
            Memuat sesi akademik...
          </p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <LoginPage />;
  }

  return (
    <DataProvider>
      <AuthenticatedWorkspace />
    </DataProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RootRouter />
          <ToastContainer />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
