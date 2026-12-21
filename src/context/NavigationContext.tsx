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
  | 'tabungan';

export interface PageParams {
  walletId?: string;
}

interface NavigationContextValue {
  activePage: AppPageId;
  pageParams: PageParams;
  navigateTo: (page: AppPageId, params?: PageParams) => void;
  goBack: () => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [activePage, setActivePage] = useState<AppPageId>('beranda');
  const [previousPage, setPreviousPage] = useState<AppPageId>('beranda');
  const [pageParams, setPageParams] = useState<PageParams>({});

  const navigateTo = useCallback(
    (page: AppPageId, params: PageParams = {}) => {
      setPreviousPage((currentPrev) =>
        activePage !== page ? activePage : currentPrev
      );
      setActivePage(page);
      setPageParams(params);
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo(0, 0);
      }
    },
    [activePage]
  );

  const goBack = useCallback(() => {
    setActivePage(previousPage);
    setPageParams({});
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [previousPage]);

  const value = useMemo<NavigationContextValue>(
    () => ({
      activePage,
      pageParams,
      navigateTo,
      goBack,
    }),
    [activePage, pageParams, navigateTo, goBack]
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
