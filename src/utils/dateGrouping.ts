import type { Transaction } from '../types/finance';

export type PeriodFilter =
  | { kind: 'month'; monthKey: string }
  | { kind: 'range'; startDate: string; endDate: string };

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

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

/**
 * Menghitung monthKey ("YYYY-MM") dari zona waktu lokal perangkat pengguna
 * agar transaksi menjelang tengah malam tidak bergeser ke bulan berikutnya akibat konversi UTC.
 */
export function toLocalMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMonthKeyLabel(monthKey: string, style: 'short' | 'long' = 'short'): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) {
    return monthKey;
  }
  const year = Number.parseInt(match[1], 10);
  const monthIndex = Number.parseInt(match[2], 10) - 1;
  if (monthIndex < 0 || monthIndex > 11) {
    return monthKey;
  }
  const monthName = style === 'long' ? FULL_MONTHS_ID[monthIndex] : SHORT_MONTHS_ID[monthIndex];
  return `${monthName} ${year}`;
}

export function getRecentMonthOptions(
  referenceDate: Date = new Date(),
  count = 3
): Array<{ monthKey: string; label: string }> {
  const options: Array<{ monthKey: string; label: string }> = [];
  const baseYear = referenceDate.getFullYear();
  const baseMonth = referenceDate.getMonth();

  for (let i = 0; i < count; i += 1) {
    const d = new Date(baseYear, baseMonth - i, 1);
    const monthKey = toLocalMonthKey(d);
    options.push({
      monthKey,
      label: formatMonthKeyLabel(monthKey, 'short'),
    });
  }

  return options;
}

export function resolveQuickDateChoice(
  choice: 'today' | 'yesterday',
  referenceDate: Date = new Date()
): Date {
  const result = new Date(referenceDate.getTime());
  if (choice === 'yesterday') {
    result.setDate(result.getDate() - 1);
  }
  return result;
}

export function formatShortDateId(date: Date): string {
  const day = date.getDate();
  const month = SHORT_MONTHS_ID[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatTimeHHMM(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatRelativeDateHeading(
  targetDate: Date,
  referenceDate: Date = new Date()
): string {
  const todayKey = toLocalDateKey(referenceDate);
  const yesterday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 1
  );
  const yesterdayKey = toLocalDateKey(yesterday);
  const targetKey = toLocalDateKey(targetDate);

  if (targetKey === todayKey) {
    return 'Hari ini';
  }
  if (targetKey === yesterdayKey) {
    return 'Kemarin';
  }
  return formatShortDateId(targetDate);
}

export function getPreviousMonthKey(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) {
    return monthKey;
  }
  const year = Number.parseInt(match[1], 10);
  const monthIndex = Number.parseInt(match[2], 10) - 1;
  return toLocalMonthKey(new Date(year, monthIndex - 1, 1));
}

export function getRemainingDaysInMonth(referenceDate: Date = new Date()): number {
  const lastDayOfMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    0
  ).getDate();
  return Math.max(0, lastDayOfMonth - referenceDate.getDate());
}

export interface TransactionDateGroup {
  dateKey: string;
  label: string;
  items: Transaction[];
}

export function groupTransactionsByDate(
  transactions: Transaction[],
  referenceDate: Date = new Date()
): TransactionDateGroup[] {
  const sorted = [...transactions].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()
  );

  const groupsMap = new Map<string, TransactionDateGroup>();

  for (const tx of sorted) {
    const dateKey = toLocalDateKey(tx.occurredAt);
    const existing = groupsMap.get(dateKey);
    if (existing) {
      existing.items.push(tx);
    } else {
      groupsMap.set(dateKey, {
        dateKey,
        label: formatRelativeDateHeading(tx.occurredAt, referenceDate),
        items: [tx],
      });
    }
  }

  return Array.from(groupsMap.values());
}

function parseDateKeyLocal(dateKey: string): Date | null {
  const match = DATE_KEY_PATTERN.exec(dateKey.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const monthIndex = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);
  const parsed = new Date(year, monthIndex, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== monthIndex ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function getMonthKeysInRange(
  startDateKey: string,
  endDateKey: string
): string[] {
  const start = parseDateKeyLocal(startDateKey);
  const end = parseDateKeyLocal(endDateKey);
  if (!start || !end) return [];

  const [from, to] = start.getTime() <= end.getTime() ? [start, end] : [end, start];
  const keys: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  const endMonth = new Date(to.getFullYear(), to.getMonth(), 1);

  while (cursor.getTime() <= endMonth.getTime() && keys.length < 36) {
    keys.push(toLocalMonthKey(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return keys;
}

export function getPresetDateRange(
  preset: '7d' | '30d' | 'cross',
  referenceDate: Date = new Date()
): { startDate: string; endDate: string } {
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  let start: Date;
  if (preset === '7d') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  } else if (preset === '30d') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 29);
  } else {
    start = new Date(end.getFullYear(), end.getMonth() - 1, 1);
  }
  return {
    startDate: toLocalDateKey(start),
    endDate: toLocalDateKey(end),
  };
}

export function formatShortDateKeyId(
  dateKey: string,
  options?: { includeYear?: boolean }
): string {
  const parsed = parseDateKeyLocal(dateKey);
  if (!parsed) return dateKey;
  const day = parsed.getDate();
  const month = SHORT_MONTHS_ID[parsed.getMonth()];
  if (options?.includeYear ?? true) {
    return `${day} ${month} ${parsed.getFullYear()}`;
  }
  return `${day} ${month}`;
}

export function formatPeriodLabel(
  period: PeriodFilter,
  options?: { includeSameYear?: boolean }
): string {
  if (period.kind === 'month') {
    return formatMonthKeyLabel(period.monthKey, 'long');
  }
  if (period.startDate === period.endDate) {
    return formatShortDateKeyId(period.startDate, { includeYear: true });
  }
  const sameYear =
    period.startDate.slice(0, 4) === period.endDate.slice(0, 4);
  const includeYears = (options?.includeSameYear ?? false) || !sameYear;
  return `${formatShortDateKeyId(period.startDate, { includeYear: includeYears })} – ${formatShortDateKeyId(period.endDate, { includeYear: includeYears })}`;
}

export function isTransactionInPeriod(
  tx: Transaction,
  period: PeriodFilter
): boolean {
  if (period.kind === 'month') {
    return tx.monthKey === period.monthKey;
  }
  const txDay = toLocalDateKey(tx.occurredAt);
  return txDay >= period.startDate && txDay <= period.endDate;
}
