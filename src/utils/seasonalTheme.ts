import type { SeasonalHolidayConfig, UserRole } from '../types/finance';
import { toLocalDateKey } from './dateGrouping';

export type AvatarThemeId =
  | 'birthday'
  | 'idulfitri'
  | 'natal'
  | 'tahun_baru'
  | 'kemerdekaan'
  | 'developer'
  | 'standard';

export interface ResolvedAvatarTheme {
  id: AvatarThemeId;
  badgeLabel: string | null;
  plaqueYear?: number;
  isThemed: boolean;
}

const FULL_MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const BIRTH_DATE_PATTERN =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Jadwal resmi Idulfitri berbasis SKB 3 Menteri RI (3 hari: Cuti Bersama H-1 + 2 Hari Libur Nasional):
 * - 2026 (1447 H): 20–22 Maret 2026 (Cuti Bersama 20 Mar + Libur Nasional 21–22 Mar)
 * - 2027 (1448 H): 9–11 Maret 2027 (Cuti Bersama 9 Mar + Libur Nasional 10–11 Mar)
 */
export const OFFICIAL_SKB_IDULFITRI_BY_YEAR: Readonly<
  Record<string, readonly string[]>
> = {
  '2026': ['2026-03-20', '2026-03-21', '2026-03-22'],
  '2027': ['2027-03-09', '2027-03-10', '2027-03-11'],
};

export function parseValidDateParts(
  dateStr: string
): { year: number; month: number; day: number } | null {
  const clean = dateStr.trim();
  if (!BIRTH_DATE_PATTERN.test(clean)) return null;

  const [yearStr, monthStr, dayStr] = clean.split('-');
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);

  if (year < 1900 || year > 9999) return null;

  // Verifikasi tanggal kalender Gregorian yang benar (mis. tolak 2025-02-29 atau 2026-04-31)
  const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function isValidBirthDateString(
  value: string,
  referenceDate: Date = new Date()
): boolean {
  const parts = parseValidDateParts(value);
  if (!parts) return false;
  const clean = value.trim();
  return clean <= toLocalDateKey(referenceDate);
}

export function normalizeBirthDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim();
  if (!clean) return null;
  return parseValidDateParts(clean) ? clean : null;
}

export function formatBirthDateId(
  birthDate: string | null | undefined,
  style: 'short' | 'long' = 'short'
): string {
  if (!birthDate) return '';
  const parts = parseValidDateParts(birthDate);
  if (!parts) return '';
  const monthLabel =
    style === 'long'
      ? FULL_MONTHS_ID[parts.month - 1]
      : SHORT_MONTHS_ID[parts.month - 1];
  return `${parts.day} ${monthLabel} ${parts.year}`;
}

function resolveSupportedIslamicCalendar(): string {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
      const calendars = Intl.supportedValuesOf('calendar');
      if (calendars.includes('islamic-umalqura')) return 'islamic-umalqura';
      if (calendars.includes('islamic-civil')) return 'islamic-civil';
      if (calendars.includes('islamic')) return 'islamic';
    }
  } catch {
    // Fallback ke islamic-umalqura bila supportedValuesOf tidak tersedia
  }
  return 'islamic-umalqura';
}

const ISLAMIC_CALENDAR_ID = resolveSupportedIslamicCalendar();

/**
 * Mengecek apakah tanggal lokal (localYear, localMonth, localDay) jatuh pada
 * 1–3 Syawal (bulan Hijriah ke-10, tanggal 1..3) menggunakan kalender Hijriah
 * Umm al-Qura tanpa pergeseran offset UTC.
 */
export function isHijriIdulfitriDate(
  localYear: number,
  localMonth: number,
  localDay: number
): boolean {
  const probeUtcNoon = new Date(
    Date.UTC(localYear, localMonth - 1, localDay, 12, 0, 0)
  );
  const candidateLocales = [
    `en-u-ca-${ISLAMIC_CALENDAR_ID}-nu-latn`,
    'en-u-ca-islamic-umalqura-nu-latn',
    'en-u-ca-islamic-nu-latn',
  ];

  for (const locale of candidateLocales) {
    try {
      const formatter = new Intl.DateTimeFormat(locale, {
        calendar: locale.includes('umalqura')
          ? 'islamic-umalqura'
          : ISLAMIC_CALENDAR_ID,
        numberingSystem: 'latn',
        month: 'numeric',
        day: 'numeric',
        timeZone: 'UTC',
      });
      const resolvedCal = formatter.resolvedOptions().calendar || '';
      if (!resolvedCal.startsWith('islamic')) {
        continue;
      }
      const parts = formatter.formatToParts(probeUtcNoon);
      const monthPart = parts.find((p) => p.type === 'month')?.value;
      const dayPart = parts.find((p) => p.type === 'day')?.value;
      const hijriMonth = monthPart ? Number.parseInt(monthPart, 10) : Number.NaN;
      const hijriDay = dayPart ? Number.parseInt(dayPart, 10) : Number.NaN;
      if (Number.isFinite(hijriMonth) && Number.isFinite(hijriDay)) {
        return hijriMonth === 10 && hijriDay >= 1 && hijriDay <= 3;
      }
    } catch {
      // Coba kandidat locale berikutnya
    }
  }

  return false;
}

/**
 * Penentuan tanggal Idulfitri 3 lapis:
 * 1. Override resmi dari Firebase Console (`appConfig/seasonalHolidays.idulfitriByYear`)
 * 2. Tabel resmi SKB 3 Menteri (20–22 Maret 2026 & 9–11 Maret 2027)
 * 3. Fallback otomatis 1–3 Syawal kalender Hijriah (`islamic-umalqura`) untuk 2028+
 */
export function isIdulfitriDate(
  referenceDate: Date,
  holidayConfig?: SeasonalHolidayConfig | null
): boolean {
  const localYear = referenceDate.getFullYear();
  const localMonth = referenceDate.getMonth() + 1;
  const localDay = referenceDate.getDate();
  const yearKey = String(localYear);
  const localDateKey = toLocalDateKey(referenceDate);

  const overrideMap = holidayConfig?.idulfitriByYear;
  if (overrideMap && typeof overrideMap === 'object') {
    for (const dates of Object.values(overrideMap)) {
      if (Array.isArray(dates) && dates.includes(localDateKey)) {
        return true;
      }
    }
    const yearOverride = overrideMap[yearKey];
    if (Array.isArray(yearOverride) && yearOverride.length > 0) {
      return false;
    }
  }

  const skbDates = OFFICIAL_SKB_IDULFITRI_BY_YEAR[yearKey];
  if (skbDates) {
    return skbDates.includes(localDateKey);
  }

  return isHijriIdulfitriDate(localYear, localMonth, localDay);
}

export function isUserBirthdayToday(
  birthDate: string | null | undefined,
  referenceDate: Date
): boolean {
  if (!birthDate) return false;
  const parts = parseValidDateParts(birthDate);
  if (!parts) return false;
  const localMonth = referenceDate.getMonth() + 1;
  const localDay = referenceDate.getDate();
  return parts.month === localMonth && parts.day === localDay;
}

/**
 * Resolusi tema & lencana avatar berdasarkan waktu lokal perangkat pengguna
 * (WIB / WITA / WIT, pukul 00:00–23:59) dengan urutan prioritas resmi v1.3.0:
 * 1. Happy Birthday (1 hari sesuai MM-DD birthDate pengguna)
 * 2. Idulfitri (3 hari sesuai override appConfig -> SKB 3 Menteri -> 1–3 Syawal)
 * 3. Hari Natal (2 hari: 24–25 Desember)
 * 4. Tahun Baru (2 hari: 31 Desember -> currentYear + 1, 1 Januari -> currentYear)
 * 5. 17 Agustus (3 hari: 16–18 Agustus)
 * Default: Developer (jika role === 'developer') atau Standar
 */
export function resolveAvatarTheme(params: {
  birthDate?: string | null;
  role?: UserRole | string | null;
  referenceDate?: Date;
  holidayConfig?: SeasonalHolidayConfig | null;
}): ResolvedAvatarTheme {
  const now = params.referenceDate ?? new Date();
  const localYear = now.getFullYear();
  const localMonth = now.getMonth() + 1;
  const localDay = now.getDate();

  if (isUserBirthdayToday(params.birthDate, now)) {
    return {
      id: 'birthday',
      badgeLabel: 'Happy Birthday',
      isThemed: true,
    };
  }

  if (isIdulfitriDate(now, params.holidayConfig)) {
    return {
      id: 'idulfitri',
      badgeLabel: 'Idulfitri',
      isThemed: true,
    };
  }

  if (localMonth === 12 && (localDay === 24 || localDay === 25)) {
    return {
      id: 'natal',
      badgeLabel: 'Edisi Natal',
      isThemed: true,
    };
  }

  if (
    (localMonth === 12 && localDay === 31) ||
    (localMonth === 1 && localDay === 1)
  ) {
    return {
      id: 'tahun_baru',
      badgeLabel: 'Tahun Baru',
      plaqueYear: localMonth === 12 ? localYear + 1 : localYear,
      isThemed: true,
    };
  }

  if (localMonth === 8 && localDay >= 16 && localDay <= 18) {
    return {
      id: 'kemerdekaan',
      badgeLabel: '17 Agustus',
      isThemed: true,
    };
  }

  if (params.role === 'developer') {
    return {
      id: 'developer',
      badgeLabel: 'Developer',
      isThemed: true,
    };
  }

  return {
    id: 'standard',
    badgeLabel: null,
    isThemed: false,
  };
}

/**
 * Menghitung sisa milidetik menuju pergantian hari pukul 00:00 waktu lokal
 * perangkat (WIB, WITA, atau WIT) agar tema otomatis berganti tanpa refresh.
 */
export function getMsUntilNextLocalMidnight(
  referenceDate: Date = new Date()
): number {
  const nextMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + 1,
    0,
    0,
    0,
    60
  );
  return Math.max(250, nextMidnight.getTime() - referenceDate.getTime());
}
