import { doc, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import type { SeasonalHolidayConfig } from '../types/finance';
import { normalizeSeasonalHolidayConfig } from './schemaValidators';

const AUTO_HOLIDAYS_STORAGE_KEY = 'dompetin_auto_holidays_v1';
const AUTO_HOLIDAYS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

interface CachedAutoHolidays {
  fetchedAt: number;
  config: SeasonalHolidayConfig;
}

export function readCachedAutoSeasonalHolidays(
  nowMs: number = Date.now()
): { config: SeasonalHolidayConfig | null; isFresh: boolean } {
  if (typeof window === 'undefined') {
    return { config: null, isFresh: false };
  }
  try {
    const raw = window.localStorage?.getItem(AUTO_HOLIDAYS_STORAGE_KEY);
    if (!raw) return { config: null, isFresh: false };
    const parsed = JSON.parse(raw) as Partial<CachedAutoHolidays>;
    if (!parsed || typeof parsed.fetchedAt !== 'number' || !parsed.config) {
      return { config: null, isFresh: false };
    }
    const normalized = normalizeSeasonalHolidayConfig(parsed.config);
    const isFresh = nowMs - parsed.fetchedAt < AUTO_HOLIDAYS_CACHE_TTL_MS;
    return { config: normalized, isFresh };
  } catch {
    return { config: null, isFresh: false };
  }
}

function writeCachedAutoSeasonalHolidays(
  config: SeasonalHolidayConfig,
  nowMs: number = Date.now()
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedAutoHolidays = { fetchedAt: nowMs, config };
    window.localStorage?.setItem(
      AUTO_HOLIDAYS_STORAGE_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // Abaikan jika quota storage penuh atau mode privat membatasi localStorage
  }
}

/**
 * Mengambil jadwal hari raya resmi terbaru secara otomatis dari endpoint
 * same-origin `/api/seasonal-holidays` (Google Calendar Resmi ID + SKB 3 Menteri)
 * dan menyimpannya ke `localStorage` agar tetap bekerja saat offline.
 */
export async function fetchAutoSeasonalHolidays(): Promise<SeasonalHolidayConfig | null> {
  const { config: cached, isFresh } = readCachedAutoSeasonalHolidays();
  if (isFresh && cached) {
    return cached;
  }

  if (
    typeof fetch !== 'function' ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return cached;
  }

  try {
    const res = await fetch('/api/seasonal-holidays', {
      headers: { Accept: 'application/json' },
      signal:
        typeof AbortSignal !== 'undefined' &&
        typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(5000)
          : undefined,
    });
    if (!res.ok) {
      return cached;
    }
    const contentType = res.headers?.get?.('content-type') || '';
    if (contentType && !contentType.includes('application/json')) {
      return cached;
    }
    const data = await res.json();
    const normalized = normalizeSeasonalHolidayConfig(data);
    if (normalized.idulfitriByYear && Object.keys(normalized.idulfitriByYear).length > 0) {
      writeCachedAutoSeasonalHolidays(normalized);
      return normalized;
    }
    return cached;
  } catch {
    return cached;
  }
}

/**
 * Berlangganan konfigurasi override manual opsional (`appConfig/seasonalHolidays`)
 * yang dikelola read-only lewat Firebase Console dan otomatis tersimpan
 * di persistentLocalCache Firestore untuk penggunaan offline.
 */
export function subscribeSeasonalHolidays(
  onNext: (config: SeasonalHolidayConfig | null) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onNext(null);
    return () => {};
  }

  const ref = doc(db, 'appConfig', 'seasonalHolidays');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onNext(null);
        return;
      }
      onNext(normalizeSeasonalHolidayConfig(snap.data()));
    },
    () => {
      // Abaikan secara aman bila dokumen belum dibuat atau akses dibatasi;
      // resolver tema otomatis fallback ke /api/seasonal-holidays, SKB 3 Menteri, & Hijriah.
      onNext(null);
    }
  );
}
