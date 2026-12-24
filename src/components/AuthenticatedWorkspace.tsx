import { Suspense, lazy, type ReactNode } from 'react';
import { AppShell } from './AppShell';
import { FinanceProvider } from '../context/FinanceContext';
import {
  NavigationProvider,
  useAppNavigation,
  type AppPageId,
} from '../context/NavigationContext';
import BerandaPage from '../pages/Beranda';

const CatatTransaksiPage = lazy(() => import('../pages/CatatTransaksi'));
const RiwayatTransaksiPage = lazy(() => import('../pages/RiwayatTransaksi'));
const LaporanAnggaranPage = lazy(() => import('../pages/LaporanAnggaran'));
const DompetRekeningPage = lazy(() => import('../pages/DompetRekening'));
const TargetTabunganPage = lazy(() => import('../pages/TargetTabungan'));
const AkunPage = lazy(() => import('../pages/Akun'));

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
    case 'akun':
      return <AkunPage />;
    case 'beranda':
    default:
      return <BerandaPage />;
  }
}

function AuthenticatedPages() {
  const { activePage } = useAppNavigation();

  return (
    <AppShell>
      <Suspense fallback={null}>{renderActivePage(activePage)}</Suspense>
    </AppShell>
  );
}

export default function AuthenticatedWorkspace() {
  return (
    <FinanceProvider>
      <NavigationProvider>
        <AuthenticatedPages />
      </NavigationProvider>
    </FinanceProvider>
  );
}
