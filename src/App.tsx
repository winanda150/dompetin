import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { AppShell } from './components/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FinanceProvider } from './context/FinanceContext';
import {
  NavigationProvider,
  useAppNavigation,
  type AppPageId,
} from './context/NavigationContext';
import BerandaPage from './pages/Beranda';
import MasukDaftarPage from './pages/MasukDaftar';

const CatatTransaksiPage = lazy(() => import('./pages/CatatTransaksi'));
const RiwayatTransaksiPage = lazy(() => import('./pages/RiwayatTransaksi'));
const LaporanAnggaranPage = lazy(() => import('./pages/LaporanAnggaran'));
const DompetRekeningPage = lazy(() => import('./pages/DompetRekening'));
const TargetTabunganPage = lazy(() => import('./pages/TargetTabungan'));

function renderActivePage(page: AppPageId): ReactNode {
  switch (page) {
    case 'catat':
      return <CatatTransaksiPage />;
    case 'transaksi':
      return <RiwayatTransaksiPage />;
    case 'anggaran':
      return <LaporanAnggaranPage />;
    case 'dompet':
      return <DompetRekeningPage />;
    case 'tabungan':
      return <TargetTabunganPage />;
    case 'beranda':
    default:
      return <BerandaPage />;
  }
}

function AuthenticatedApp() {
  const { activePage } = useAppNavigation();

  return (
    <AppShell>
      <Suspense fallback={null}>{renderActivePage(activePage)}</Suspense>
    </AppShell>
  );
}

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user) {
    return <MasukDaftarPage />;
  }

  return (
    <FinanceProvider>
      <NavigationProvider>
        <AuthenticatedApp />
      </NavigationProvider>
    </FinanceProvider>
  );
}

export default function App() {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.location.pathname !== '/'
    ) {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
