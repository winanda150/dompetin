import { useEffect, useMemo, useState } from 'react';
import type { SeasonalHolidayConfig, UserProfile } from '../types/finance';
import { toLocalDateKey } from '../utils/dateGrouping';
import {
  getMsUntilNextLocalMidnight,
  resolveAvatarTheme,
  type ResolvedAvatarTheme,
} from '../utils/seasonalTheme';

/**
 * Menghitung tema & lencana avatar aktif berdasarkan profil pengguna,
 * sinkronisasi jadwal resmi otomatis (`/api/seasonal-holidays`), konfigurasi
 * opsional `appConfig/seasonalHolidays`, serta tanggal kalender pada zona waktu
 * lokal perangkat pengguna (WIB / WITA / WIT) lengkap dengan timer 00:00 lokal.
 */
export function useActiveAvatarTheme(
  user: UserProfile | null,
  isFirebaseReady = true
): ResolvedAvatarTheme {
  const [localDateKey, setLocalDateKey] = useState<string>(() =>
    toLocalDateKey(new Date())
  );
  const [autoHolidayConfig, setAutoHolidayConfig] =
    useState<SeasonalHolidayConfig | null>(null);
  const [manualHolidayConfig, setManualHolidayConfig] =
    useState<SeasonalHolidayConfig | null>(null);

  useEffect(() => {
    let midnightTimer: number | null = null;

    const syncLocalDayAndArmTimer = () => {
      const now = new Date();
      const latestKey = toLocalDateKey(now);
      setLocalDateKey((prev) => (prev === latestKey ? prev : latestKey));

      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      midnightTimer = window.setTimeout(
        syncLocalDayAndArmTimer,
        getMsUntilNextLocalMidnight(now)
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncLocalDayAndArmTimer();
      }
    };

    syncLocalDayAndArmTimer();
    window.addEventListener('focus', syncLocalDayAndArmTimer);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      window.removeEventListener('focus', syncLocalDayAndArmTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const localYearKey = localDateKey.slice(0, 4);

  useEffect(() => {
    if (!user?.uid) {
      setAutoHolidayConfig(null);
      setManualHolidayConfig(null);
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    void import('../services/seasonalHolidayService').then((mod) => {
      if (cancelled) return;
      void mod.fetchAutoSeasonalHolidays().then((cfg) => {
        if (!cancelled && cfg) {
          setAutoHolidayConfig(cfg);
        }
      });

      if (isFirebaseReady) {
        unsubscribe = mod.subscribeSeasonalHolidays((cfg) => {
          if (!cancelled) {
            setManualHolidayConfig(cfg);
          }
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [user?.uid, isFirebaseReady, localYearKey]);

  const holidayConfig = useMemo<SeasonalHolidayConfig | null>(() => {
    const merged = {
      ...(autoHolidayConfig?.idulfitriByYear ?? {}),
      ...(manualHolidayConfig?.idulfitriByYear ?? {}),
    };
    return Object.keys(merged).length > 0 ? { idulfitriByYear: merged } : null;
  }, [autoHolidayConfig, manualHolidayConfig]);

  return useMemo(() => {
    const [y, m, d] = localDateKey.split('-').map((v) => Number.parseInt(v, 10));
    const localDate =
      Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
        ? new Date(y, m - 1, d, 12, 0, 0)
        : new Date();

    return resolveAvatarTheme({
      birthDate: user?.birthDate,
      role: user?.role,
      referenceDate: localDate,
      holidayConfig,
    });
  }, [user?.birthDate, user?.role, localDateKey, holidayConfig]);
}
