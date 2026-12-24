import { useEffect, useRef, type ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import {
  useAppNavigation,
  type AppPageId,
} from '../context/NavigationContext';
import { DompetinLogoIcon } from './DompetinLogo';
import { Icon } from './Icon';

interface NavItem {
  page: AppPageId;
  label: string;
  shortLabel: string;
  icon: string;
  filled?: boolean;
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  { page: 'beranda', label: 'Beranda', shortLabel: 'Beranda', icon: 'home' },
  {
    page: 'transaksi',
    label: 'Transaksi',
    shortLabel: 'Transaksi',
    icon: 'receipt_long',
  },
  {
    page: 'anggaran',
    label: 'Anggaran',
    shortLabel: 'Anggaran',
    icon: 'pie_chart',
  },
  {
    page: 'dompet',
    label: 'Dompet',
    shortLabel: 'Dompet',
    icon: 'wallet',
  },
  {
    page: 'tabungan',
    label: 'Target Tabungan',
    shortLabel: 'Tabungan',
    icon: 'savings',
  },
];

function getUserInitials(nameOrEmail: string | undefined): string {
  const clean = (nameOrEmail || '').trim();
  if (!clean) return 'P';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

// Mobile & Tablet (< 1024px): Bottom Navigation Bar 4 tab utama (Opsi A: Beranda · Transaksi · Anggaran · Akun)
const MOBILE_NAV_ITEMS: NavItem[] = [
  { page: 'beranda', label: 'Beranda', shortLabel: 'Beranda', icon: 'home' },
  {
    page: 'transaksi',
    label: 'Riwayat Transaksi',
    shortLabel: 'Transaksi',
    icon: 'receipt_long',
  },
  {
    page: 'anggaran',
    label: 'Laporan & Anggaran',
    shortLabel: 'Anggaran',
    icon: 'pie_chart',
  },
  {
    page: 'akun',
    label: 'Akun & Pengaturan',
    shortLabel: 'Akun',
    icon: 'person',
  },
];

const DEFAULT_DOC_TITLE = 'Dompetin - Pengelolaan Keuangan Pribadi';

const PAGE_TITLES: Record<AppPageId, string> = {
  beranda: 'Beranda - Dompetin',
  catat: 'Catat Transaksi - Dompetin',
  transaksi: 'Riwayat Transaksi - Dompetin',
  anggaran: 'Laporan & Anggaran - Dompetin',
  dompet: 'Dompet & Rekening - Dompetin',
  tabungan: 'Target Tabungan - Dompetin',
  akun: 'Akun & Pengaturan - Dompetin',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { isOffline, toasts, dismissToast } = useFinance();
  const { activePage, activeBottomNavPage, navigateTo } = useAppNavigation();

  // Layar fokus tanpa distraksi navigasi utama
  const isFocusedFlow = activePage === 'catat';
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const bottomNavRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainScrollRef.current?.scrollTo?.(0, 0);
  }, [activePage]);

  useEffect(() => {
    document.title = PAGE_TITLES[activePage] || DEFAULT_DOC_TITLE;
    return () => {
      document.title = DEFAULT_DOC_TITLE;
    };
  }, [activePage]);

  useEffect(() => {
    const navEl = bottomNavRef.current;
    if (!navEl) return;

    const blockScroll = (event: WheelEvent | TouchEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    navEl.addEventListener('wheel', blockScroll, { passive: false });
    navEl.addEventListener('touchmove', blockScroll, { passive: false });
    return () => {
      navEl.removeEventListener('wheel', blockScroll);
      navEl.removeEventListener('touchmove', blockScroll);
    };
  }, [isFocusedFlow]);

  const scrollToTopSmooth = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    if (mainScrollRef.current && mainScrollRef.current.scrollTop > 0) {
      mainScrollRef.current.scrollTo?.({ top: 0, behavior });
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.scrollTo === 'function' &&
      (window.scrollY > 0 || document.documentElement.scrollTop > 0)
    ) {
      window.scrollTo({ top: 0, behavior });
    }
  };

  const handleNavClick = (
    targetPage: AppPageId,
    isAlreadyActive = activePage === targetPage
  ) => {
    if (isAlreadyActive) {
      scrollToTopSmooth();
      return;
    }
    navigateTo(targetPage);
  };

  if (isFocusedFlow) {
    return (
      <div className="min-h-dvh bg-surface text-on-surface">
        {children}
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className="app-shell-root min-h-dvh bg-surface text-on-surface lg:flex lg:h-dvh lg:overflow-hidden">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2.5 focus:text-label-lg focus:text-primary-on"
      >
        Lewati ke konten utama
      </a>

      {/* Left Sidebar (240px) dengan scroll independen tanpa scrollbar terlihat */}
      <aside
        aria-label="Menu utama Dompetin"
        className="scrollbar-none hidden w-60 shrink-0 flex-col justify-between gap-6 overflow-y-auto overscroll-y-contain border-r border-outline-variant/40 bg-surface-container-lowest p-6 print:hidden lg:flex"
      >
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-2.5 px-1">
            <DompetinLogoIcon size={36} className="h-9 w-9" />
            <span className="font-display text-headline-md tracking-tight text-on-surface">
              Dompetin
            </span>
          </div>

          <nav aria-label="Navigasi desktop" className="flex flex-col gap-1">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const active = activePage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNavClick(item.page, active)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-4 py-2.5 text-left text-label-lg transition-colors duration-state ease-state ${
                    active
                      ? 'bg-surface-variant font-semibold text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <Icon name={item.icon} filled={item.filled ?? active} size={20} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-outline-variant/40 pt-4">
          <button
            type="button"
            onClick={() => handleNavClick('akun', activePage === 'akun')}
            aria-current={activePage === 'akun' ? 'page' : undefined}
            aria-label="Buka halaman Akun & Pengaturan"
            className={`-mx-2 flex min-h-[48px] w-[calc(100%+1rem)] items-center gap-2.5 rounded-md p-2 text-left transition-colors duration-state ease-state ${
              activePage === 'akun'
                ? 'bg-surface-variant text-primary'
                : 'text-on-surface hover:bg-surface-container-low'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-label-lg ${
                activePage === 'akun'
                  ? 'bg-primary text-primary-on'
                  : 'bg-surface-variant text-primary'
              }`}
            >
              {getUserInitials(user?.displayName || user?.email)}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block truncate font-display text-label-lg ${
                  activePage === 'akun' ? 'text-primary' : 'text-on-surface'
                }`}
              >
                {user?.displayName || 'Pengguna'}
              </span>
              <span className="block truncate text-label-sm text-on-surface-variant">
                {activePage === 'akun'
                  ? 'Akun & Pengaturan'
                  : user?.email || 'IDR'}
              </span>
            </span>
          </button>
        </div>
      </aside>

      {/* Area Konten Utama */}
      <div
        ref={mainScrollRef}
        className="app-shell-main-scroll flex min-h-dvh min-w-0 flex-1 flex-col lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-contain"
      >
        {isOffline ? (
          <div
            role="status"
            className="border-b border-outline-variant/40 bg-surface-container px-4 py-2 text-center text-label-sm text-on-surface-variant"
          >
            Koneksi offline: perubahan disimpan ke cache perangkat dan akan
            tersinkronisasi otomatis saat kembali online.
          </div>
        ) : null}

        <main
          id="konten-utama"
          className="mx-auto w-full max-w-[1440px] flex-1 px-page-margin pb-24 pt-4 sm:px-6 sm:pt-5 lg:px-8 lg:py-6"
        >
          {children}
        </main>

        {/* Bottom Navigation 4 Tab untuk Mobile & Tablet (< 1024px) */}
        <nav
          ref={bottomNavRef}
          aria-label="Navigasi utama bawah"
          className="fixed inset-x-0 bottom-0 z-20 touch-none overscroll-y-contain border-t border-outline-variant/40 bg-surface-container-lowest/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md print:hidden lg:hidden"
        >
          <div className="grid w-full grid-cols-4 gap-1 px-2 py-2 sm:gap-2 sm:px-6">
            {MOBILE_NAV_ITEMS.map((item) => {
              const isCurrentPage = activePage === item.page;
              const active = activeBottomNavPage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNavClick(item.page, active)}
                  aria-current={isCurrentPage ? 'page' : undefined}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-label-sm transition-colors duration-state ease-state ${
                    active
                      ? 'bg-surface-variant font-semibold text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
                  }`}
                >
                  <Icon name={item.icon} filled={item.filled ?? active} size={22} />
                  <span className="truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Array<{ id: string; text: string; tone: 'success' | 'error' | 'info' }>;
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-50 flex max-w-sm flex-col gap-2 print:hidden lg:bottom-6 lg:right-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-md border px-4 py-3 shadow-floating ${
            toast.tone === 'error'
              ? 'border-error/40 bg-error-container text-error-on-container'
              : 'border-primary/30 bg-surface-container-lowest text-on-surface'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Icon
              name={
                toast.tone === 'error'
                  ? 'error'
                  : toast.tone === 'info'
                    ? 'info'
                    : 'check_circle'
              }
              size={20}
              className={
                toast.tone === 'error'
                  ? 'text-error'
                  : 'text-primary'
              }
            />
            <span className="text-body-md font-medium">{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Tutup pemberitahuan"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-on-surface-variant hover:text-on-surface"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
