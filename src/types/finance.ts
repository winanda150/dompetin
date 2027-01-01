export type AuthProviderType = 'password' | 'google.com';

export type UserRole = 'developer';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: 'IDR';
  authProvider: AuthProviderType;
  photoURL?: string | null;
  role?: UserRole | null;
  birthDate?: string | null;
  createdAt: Date;
}

export interface SeasonalHolidayConfig {
  idulfitriByYear?: Record<string, string[]>;
}

export type WalletType = 'bank' | 'ewallet' | 'cash';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  accountMask?: string;
  balance: number;
  isActive: boolean;
  updatedAt: Date;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export const EXPENSE_CATEGORIES = [
  'Makanan',
  'Transport',
  'Belanja',
  'Minuman',
  'Tagihan',
  'Lainnya',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_CATEGORIES = [
  'Uang Saku',
  'Gaji',
  'Bonus',
  'Usaha',
  'Beasiswa',
  'Lainnya',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  walletId: string;
  targetWalletId: string | null;
  category: string;
  note?: string;
  occurredAt: Date;
  monthKey: string;
  createdAt: Date;
}

export interface BudgetCategoryItem {
  limit: number | null;
  spent: number;
}

export type BudgetCategoriesMap = Record<ExpenseCategory, BudgetCategoryItem>;

export interface Budget {
  monthKey: string;
  totalLimit: number;
  totalSpent: number;
  totalIncome: number;
  categories: BudgetCategoriesMap;
  updatedAt: Date;
}

export interface SavingGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadlineLabel: string;
  icon: string;
  updatedAt: Date;
}

export interface CreateTransactionInput {
  type: 'expense' | 'income';
  amount: number;
  walletId: string;
  category: string;
  note?: string;
  occurredAt: Date;
  createdAt?: Date;
}

export interface UpdateTransactionInput {
  type: 'expense' | 'income';
  amount: number;
  walletId: string;
  category: string;
  note?: string;
  occurredAt: Date;
}

export interface CreateWalletInput {
  name: string;
  type: WalletType;
  accountMask?: string;
  initialBalance: number;
  createdAt?: Date;
}

export interface TransferBalanceInput {
  fromWalletId: string;
  toWalletId: string;
  amount: number;
  note?: string;
  occurredAt?: Date;
  createdAt?: Date;
}

export interface CreateGoalInput {
  title: string;
  targetAmount: number;
  deadlineLabel: string;
  icon?: string;
  createdAt?: Date;
}

export interface GoalDepositInput {
  goalId: string;
  walletId: string;
  amount: number;
}

export const DEFAULT_CATEGORY_LIMITS: Record<ExpenseCategory, number | null> = {
  Makanan: 2000000,
  Belanja: 1000000,
  Transport: 800000,
  Minuman: 300000,
  Tagihan: 900000,
  Lainnya: null,
};

export const CATEGORY_ICONS: Record<string, string> = {
  Makanan: 'restaurant',
  Transport: 'directions_car',
  Belanja: 'shopping_bag',
  Minuman: 'local_cafe',
  Tagihan: 'receipt_long',
  'Uang Saku': 'payments',
  Gaji: 'account_balance_wallet',
  Bonus: 'redeem',
  Usaha: 'storefront',
  Beasiswa: 'school',
  'Pindah Saldo': 'swap_horiz',
  Tabungan: 'savings',
  Lainnya: 'category',
};

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  bank: 'Rekening Bank',
  ewallet: 'E-Wallet',
  cash: 'Uang Tunai',
};

export const WALLET_TYPE_ICONS: Record<WalletType, string> = {
  bank: 'account_balance',
  ewallet: 'smartphone',
  cash: 'payments',
};

export function createEmptyBudget(monthKey: string): Budget {
  const categories = {} as BudgetCategoriesMap;
  let totalLimit = 0;

  for (const cat of EXPENSE_CATEGORIES) {
    const limit = DEFAULT_CATEGORY_LIMITS[cat];
    categories[cat] = { limit, spent: 0 };
    if (typeof limit === 'number') {
      totalLimit += limit;
    }
  }

  return {
    monthKey,
    totalLimit,
    totalSpent: 0,
    totalIncome: 0,
    categories,
    updatedAt: new Date(),
  };
}

export function isExpenseCategory(category: string): category is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(category);
}
