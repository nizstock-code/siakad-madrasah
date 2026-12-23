import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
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
import { JadwalPage } from './pages/JadwalPage';
import { AbsensiPage } from './pages/AbsensiPage';
import { NilaiPage } from './pages/NilaiPage';
import { KesiswaanPage } from './pages/KesiswaanPage';
import { PengumumanPage } from './pages/PengumumanPage';
import { RekapPage } from './pages/RekapPage';
import { PenggunaPage } from './pages/PenggunaPage';
import { PengaturanPage } from './pages/PengaturanPage';

function AuthenticatedWorkspace() {
  const { profile, hasMenu } = useAuth();
  const { isFetching } = useData();
  const [activePage, setActivePage] = useState<MenuKey>('dashboard');

  // Pastikan halaman aktif selalu sesuai izin role saat profil berubah
  useEffect(() => {
    if (profile && !hasMenu(activePage)) {
      setActivePage('dashboard');
    }
  }, [profile, activePage, hasMenu]);

  const handleNavigate = (page: MenuKey) => {
    if (!hasMenu(page)) return;
    setActivePage(page);
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={handleNavigate} />;
      case 'siswa':
        return <SiswaPage />;
      case 'guru':
        return <GuruPage />;
      case 'kelas':
        return <KelasPage />;
      case 'jadwal':
        return <JadwalPage />;
      case 'absensi':
        return <AbsensiPage />;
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
      <div className="min-h-screen flex items-center justify-center bg-[#F3F4FA] p-6">
        <div className="soft-card px-8 py-7 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl sidebar-gradient text-white flex items-center justify-center mx-auto shadow-md animate-pulse">
            <GraduationCap className="w-6 h-6" />
          </div>
          <p className="text-sm font-extrabold text-[#23213D]">Memuat sesi akademik...</p>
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
    <ToastProvider>
      <AuthProvider>
        <RootRouter />
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
