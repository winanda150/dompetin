import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'dompetin_theme_mode';

function isValidThemeMode(value: string | null): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

function readStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidThemeMode(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

function readSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

interface ThemeContextValue {
  mode: ThemeMode;
  systemPrefersDark: boolean;
  resolvedTheme: ResolvedTheme;
  statusLabel: string;
  badgeLabel: string;
  setMode: (nextMode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => readStoredThemeMode());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    readSystemPrefersDark()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setModeState(isValidThemeMode(event.newValue) ? event.newValue : 'system');
      }
    };

    window.addEventListener('storage', handleStorage);

    let mql: MediaQueryList | null = null;
    try {
      if (typeof window.matchMedia === 'function') {
        mql = window.matchMedia('(prefers-color-scheme: dark)');
        setSystemPrefersDark(mql.matches);
      }
    } catch {
      mql = null;
    }

    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };

    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleMediaChange);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(handleMediaChange);
      }
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', handleMediaChange);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(handleMediaChange);
        }
      }
    };
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }
  }, []);

  const resolvedTheme: ResolvedTheme =
    mode === 'dark' || (mode === 'system' && systemPrefersDark) ? 'dark' : 'light';

  const statusLabel =
    mode === 'system'
      ? `Ikuti Sistem (${systemPrefersDark ? 'Gelap' : 'Terang'})`
      : mode === 'dark'
        ? 'Mode Gelap aktif di perangkat'
        : 'Mode Terang aktif di perangkat';

  const badgeLabel =
    mode === 'system' ? 'Sistem' : mode === 'dark' ? 'Gelap' : 'Terang';

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      systemPrefersDark,
      resolvedTheme,
      statusLabel,
      badgeLabel,
      setMode,
    }),
    [mode, systemPrefersDark, resolvedTheme, statusLabel, badgeLabel, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme harus digunakan di dalam ThemeProvider');
  }
  return ctx;
}

/**
 * Menerapkan class `.dark` ke `<html>` hanya saat pengguna terautentikasi.
 * Halaman Masuk / Daftar / Lupa Kata Sandi selalu tampil dalam Mode Terang
 * tanpa menghapus preferensi tema tersimpan di localStorage.
 */
export function useApplyDocumentTheme(isAuthenticated: boolean) {
  const { resolvedTheme } = useTheme();

  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    const shouldBeDark = isAuthenticated && resolvedTheme === 'dark';
    document.documentElement.classList.toggle('dark', shouldBeDark);
  }, [isAuthenticated, resolvedTheme]);
}
