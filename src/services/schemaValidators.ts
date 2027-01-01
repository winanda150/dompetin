import { Timestamp, type DocumentData } from 'firebase/firestore';
import {
  DEFAULT_CATEGORY_LIMITS,
  EXPENSE_CATEGORIES,
  type AuthProviderType,
  type Budget,
  type BudgetCategoriesMap,
  type SavingGoal,
  type SeasonalHolidayConfig,
  type Transaction,
  type TransactionType,
  type UserProfile,
  type UserRole,
  type Wallet,
  type WalletType,
} from '../types/finance';
import {
  BIRTH_DATE_PATTERN,
  normalizeBirthDate,
} from '../utils/seasonalTheme';

export function parseDateValue(raw: unknown, fallback: Date = new Date()): Date {
  if (raw instanceof Timestamp) {
    return raw.toDate();
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw;
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return fallback;
}

export function parseSafeInt(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  return fallback;
}

export function normalizeUserProfile(uid: string, data: DocumentData): UserProfile {
  const providerRaw = data.authProvider;
  const authProvider: AuthProviderType =
    providerRaw === 'google.com' ? 'google.com' : 'password';
  const role: UserRole | null =
    data.role === 'developer' ? 'developer' : null;
  const birthDate = normalizeBirthDate(data.birthDate);
  const photoURL =
    typeof data.photoURL === 'string' && data.photoURL.trim()
      ? data.photoURL.trim().slice(0, 512)
      : null;

  return {
    uid,
    displayName:
      typeof data.displayName === 'string' && data.displayName.trim()
        ? data.displayName.trim()
        : 'Pengguna Dompetin',
    email: typeof data.email === 'string' ? data.email : '',
    currency: 'IDR',
    authProvider,
    photoURL,
    role,
    birthDate,
    createdAt: parseDateValue(data.createdAt),
  };
}

export function normalizeSeasonalHolidayConfig(
  data?: DocumentData | null
): SeasonalHolidayConfig {
  if (!data || typeof data !== 'object') {
    return {};
  }
  const rawMap = data.idulfitriByYear;
  if (!rawMap || typeof rawMap !== 'object') {
    return {};
  }

  const cleaned: Record<string, string[]> = {};
  for (const [yearKey, rawDates] of Object.entries(
    rawMap as Record<string, unknown>
  )) {
    if (!/^\d{4}$/.test(yearKey) || !Array.isArray(rawDates)) continue;
    const validDates = rawDates
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => BIRTH_DATE_PATTERN.test(item));
    if (validDates.length > 0) {
      cleaned[yearKey] = validDates;
    }
  }

  return Object.keys(cleaned).length > 0 ? { idulfitriByYear: cleaned } : {};
}

export function normalizeWallet(id: string, data: DocumentData): Wallet {
  const rawType = data.type;
  const type: WalletType =
    rawType === 'bank' || rawType === 'ewallet' || rawType === 'cash'
      ? rawType
      : 'cash';

  return {
    id,
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : 'Dompet',
    type,
    accountMask:
      typeof data.accountMask === 'string' && data.accountMask.trim()
        ? data.accountMask.trim()
        : undefined,
    balance: parseSafeInt(data.balance, 0),
    isActive: typeof data.isActive === 'boolean' ? data.isActive : true,
    updatedAt: parseDateValue(data.updatedAt),
  };
}

export function normalizeTransaction(id: string, data: DocumentData): Transaction {
  const rawType = data.type;
  const type: TransactionType =
    rawType === 'income' || rawType === 'transfer' || rawType === 'expense'
      ? rawType
      : 'expense';

  const occurredAt = parseDateValue(data.occurredAt);
  const year = occurredAt.getFullYear();
  const month = String(occurredAt.getMonth() + 1).padStart(2, '0');
  const fallbackMonthKey = `${year}-${month}`;

  return {
    id,
    type,
    amount: Math.max(1, parseSafeInt(data.amount, 1)),
    walletId: typeof data.walletId === 'string' ? data.walletId : '',
    targetWalletId:
      type === 'transfer' && typeof data.targetWalletId === 'string'
        ? data.targetWalletId
        : null,
    category:
      typeof data.category === 'string' && data.category.trim()
        ? data.category.trim()
        : 'Lainnya',
    note:
      typeof data.note === 'string' && data.note.trim()
        ? data.note.trim()
        : undefined,
    occurredAt,
    monthKey:
      typeof data.monthKey === 'string' && /^\d{4}-\d{2}$/.test(data.monthKey)
        ? data.monthKey
        : fallbackMonthKey,
    createdAt: parseDateValue(data.createdAt, occurredAt),
  };
}

export function normalizeBudget(monthKey: string, data: DocumentData): Budget {
  const rawCategories =
    data.categories && typeof data.categories === 'object'
      ? (data.categories as Record<string, unknown>)
      : {};

  const categories = {} as BudgetCategoriesMap;
  let computedLimitSum = 0;

  for (const cat of EXPENSE_CATEGORIES) {
    const entry =
      rawCategories[cat] && typeof rawCategories[cat] === 'object'
        ? (rawCategories[cat] as Record<string, unknown>)
        : undefined;

    const defaultLimit = DEFAULT_CATEGORY_LIMITS[cat];
    let limit: number | null = defaultLimit;

    if (entry && 'limit' in entry) {
      if (entry.limit === null) {
        limit = null;
      } else if (typeof entry.limit === 'number' && Number.isFinite(entry.limit)) {
        limit = Math.max(0, Math.round(entry.limit));
      }
    }

    if (cat === 'Lainnya') {
      limit = null;
    }

    const spent = entry ? Math.max(0, parseSafeInt(entry.spent, 0)) : 0;
    categories[cat] = { limit, spent };

    if (typeof limit === 'number') {
      computedLimitSum += limit;
    }
  }

  return {
    monthKey,
    totalLimit:
      typeof data.totalLimit === 'number' && Number.isFinite(data.totalLimit)
        ? Math.max(0, Math.round(data.totalLimit))
        : computedLimitSum,
    totalSpent: Math.max(0, parseSafeInt(data.totalSpent, 0)),
    totalIncome: Math.max(0, parseSafeInt(data.totalIncome, 0)),
    categories,
    updatedAt: parseDateValue(data.updatedAt),
  };
}

export function normalizeSavingGoal(id: string, data: DocumentData): SavingGoal {
  return {
    id,
    title:
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim()
        : 'Target Tabungan',
    targetAmount: Math.max(1, parseSafeInt(data.targetAmount, 1000000)),
    currentAmount: Math.max(0, parseSafeInt(data.currentAmount, 0)),
    deadlineLabel:
      typeof data.deadlineLabel === 'string' ? data.deadlineLabel.trim() : '',
    icon:
      typeof data.icon === 'string' && data.icon.trim()
        ? data.icon.trim()
        : 'savings',
    updatedAt: parseDateValue(data.updatedAt),
  };
}
