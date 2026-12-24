import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type AppPageId =
  | 'beranda'
  | 'catat'
  | 'transaksi'
  | 'anggaran'
  | 'dompet'
  | 'tabungan'
  | 'akun';

export interface PageParams {
  walletId?: string;
}

const BOTTOM_NAV_PAGES: ReadonlySet<AppPageId> = new Set<AppPageId>([
  'beranda',
  'transaksi',
  'anggaran',
  'akun',
]);

interface NavigationContextValue {
  activePage: AppPageId;
  activeBottomNavPage: AppPageId;
  pageParams: PageParams;
  navigateTo: (page: AppPageId, params?: PageParams) => void;
  goBack: () => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [activePage, setActivePage] = useState<AppPageId>('beranda');
  const [previousPage, setPreviousPage] = useState<AppPageId>('beranda');
  const [lastBottomNavPage, setLastBottomNavPage] =
    useState<AppPageId>('beranda');
  const [pageParams, setPageParams] = useState<PageParams>({});

  const navigateTo = useCallback(
    (page: AppPageId, params: PageParams = {}) => {
      setPreviousPage((currentPrev) =>
        activePage !== page ? activePage : currentPrev
      );
      if (BOTTOM_NAV_PAGES.has(page)) {
        setLastBottomNavPage(page);
      }
      setActivePage(page);
      setPageParams(params);
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo(0, 0);
      }
    },
    [activePage]
  );

  const goBack = useCallback(() => {
    if (BOTTOM_NAV_PAGES.has(previousPage)) {
      setLastBottomNavPage(previousPage);
    }
    setActivePage(previousPage);
    setPageParams({});
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [previousPage]);

  const activeBottomNavPage = BOTTOM_NAV_PAGES.has(activePage)
    ? activePage
    : lastBottomNavPage;

  const value = useMemo<NavigationContextValue>(
    () => ({
      activePage,
      activeBottomNavPage,
      pageParams,
      navigateTo,
      goBack,
    }),
    [activePage, activeBottomNavPage, pageParams, navigateTo, goBack]
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useAppNavigation(): NavigationContextValue {
  const ctx = useContext(NavigationContext);
  if (!ctx) {
    throw new Error(
      'useAppNavigation harus dipanggil di dalam NavigationProvider.'
    );
  }
  return ctx;
}
