import { Timestamp, doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  EXPENSE_CATEGORIES,
  createEmptyBudget,
  isExpenseCategory,
  type Budget,
  type ExpenseCategory,
  type Transaction,
} from '../types/finance';
import { normalizeBudget } from './schemaValidators';
import {
  buildMissingBudgetFields,
  syncMissingSubcollectionDocs,
} from './schemaBackfill';

const MAX_BUDGET_LIMIT = 1_000_000_000_000;
const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Menghitung ulang totalSpent, totalIncome, dan spent per kategori dari
 * transaksi aktual bulan terkait sambil mempertahankan batas (limit) anggaran.
 */
export function reconcileBudgetWithTransactions(
  budget: Budget,
  transactions: readonly Transaction[]
): Budget {
  let totalSpent = 0;
  let totalIncome = 0;
  const spentByCategory = {} as Record<ExpenseCategory, number>;

  for (const cat of EXPENSE_CATEGORIES) {
    spentByCategory[cat] = 0;
  }

  for (const tx of transactions) {
    if (tx.monthKey !== budget.monthKey) continue;
    if (tx.type === 'expense') {
      totalSpent = Math.min(MAX_BUDGET_LIMIT, totalSpent + tx.amount);
      const catKey: ExpenseCategory = isExpenseCategory(tx.category)
        ? tx.category
        : 'Lainnya';
      spentByCategory[catKey] = Math.min(
        MAX_BUDGET_LIMIT,
        spentByCategory[catKey] + tx.amount
      );
    } else if (tx.type === 'income') {
      totalIncome = Math.min(MAX_BUDGET_LIMIT, totalIncome + tx.amount);
    }
  }

  const nextCategories = {} as Budget['categories'];
  for (const cat of EXPENSE_CATEGORIES) {
    nextCategories[cat] = {
      ...budget.categories[cat],
      spent: spentByCategory[cat],
    };
  }

  return {
    ...budget,
    totalSpent,
    totalIncome,
    categories: nextCategories,
  };
}

export function hasBudgetSpentMismatch(
  stored: Budget,
  reconciled: Budget
): boolean {
  if (
    stored.totalSpent !== reconciled.totalSpent ||
    stored.totalIncome !== reconciled.totalIncome
  ) {
    return true;
  }
  return EXPENSE_CATEGORIES.some(
    (cat) => stored.categories[cat].spent !== reconciled.categories[cat].spent
  );
}

function buildBudgetSpentFingerprint(budget: Budget): string {
  const categoryPart = EXPENSE_CATEGORIES.map(
    (cat) => `${cat}:${budget.categories[cat].spent}`
  ).join(',');
  return `${budget.monthKey}|${budget.totalSpent}|${budget.totalIncome}|${categoryPart}`;
}

export function subscribeMonthlyBudget(
  uid: string,
  monthKey: string,
  onNext: (budget: Budget) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const budgetRef = doc(db, 'users', uid, 'budgets', monthKey);
  return onSnapshot(
    budgetRef,
    (snap) => {
      if (!snap.exists()) {
        onNext(createEmptyBudget(monthKey));
        return;
      }
      const data = snap.data();
      onNext(normalizeBudget(monthKey, data));
      if (!snap.metadata?.fromCache) {
        const patch = buildMissingBudgetFields(monthKey, data, {
          fallbackTimestamp: Timestamp.now(),
        });
        if (patch) {
          void syncMissingSubcollectionDocs(uid, 'budgets', [
            { docId: monthKey, patch },
          ]);
        }
      }
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat data anggaran bulanan.'));
    }
  );
}

async function syncMonthlyBudgetTotals(
  uid: string,
  monthKey: string,
  reconciled: Budget
): Promise<void> {
  if (!MONTH_KEY_PATTERN.test(monthKey) || !db) {
    return;
  }

  const firestore = db;
  const now = Timestamp.now();

  await runTransaction(firestore, async (tx) => {
    const budgetRef = doc(firestore, 'users', uid, 'budgets', monthKey);
    const snap = await tx.get(budgetRef);
    const current = snap.exists()
      ? normalizeBudget(monthKey, snap.data())
      : createEmptyBudget(monthKey);

    if (!hasBudgetSpentMismatch(current, reconciled)) {
      return;
    }

    const nextCategories = { ...current.categories };
    for (const cat of EXPENSE_CATEGORIES) {
      nextCategories[cat] = {
        ...nextCategories[cat],
        spent: reconciled.categories[cat].spent,
      };
    }

    tx.set(budgetRef, {
      monthKey,
      totalLimit: current.totalLimit,
      totalSpent: reconciled.totalSpent,
      totalIncome: reconciled.totalIncome,
      categories: nextCategories,
      createdAt:
        snap.exists() && snap.data().createdAt ? snap.data().createdAt : now,
      updatedAt: now,
    });
  });
}

export async function syncDriftedMonthlyBudgetIfNeeded(
  uid: string,
  stored: Budget,
  reconciled: Budget,
  syncedKeys: Set<string>
): Promise<void> {
  if (!hasBudgetSpentMismatch(stored, reconciled)) {
    return;
  }
  const key = `${uid}:${buildBudgetSpentFingerprint(reconciled)}`;
  if (syncedKeys.has(key)) {
    return;
  }
  syncedKeys.add(key);
  try {
    await syncMonthlyBudgetTotals(uid, reconciled.monthKey, reconciled);
  } catch {
    syncedKeys.delete(key);
  }
}

export async function saveMonthlyBudgetLimits(
  uid: string,
  monthKey: string,
  limits: Partial<Record<ExpenseCategory, number | null>>
): Promise<void> {
  if (!MONTH_KEY_PATTERN.test(monthKey)) {
    throw new Error('Format periode bulan anggaran tidak valid.');
  }
  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const now = Timestamp.now();

  await runTransaction(firestore, async (tx) => {
    const budgetRef = doc(firestore, 'users', uid, 'budgets', monthKey);
    const snap = await tx.get(budgetRef);
    const current = snap.exists()
      ? normalizeBudget(monthKey, snap.data())
      : createEmptyBudget(monthKey);

    const nextCategories = { ...current.categories };
    let totalLimit = 0;

    for (const cat of EXPENSE_CATEGORIES) {
      if (cat === 'Lainnya') {
        nextCategories[cat] = { ...nextCategories[cat], limit: null };
        continue;
      }
      const incoming = limits[cat];
      const resolvedLimit =
        typeof incoming === 'number' && Number.isFinite(incoming)
          ? Math.min(MAX_BUDGET_LIMIT, Math.max(0, Math.round(incoming)))
          : nextCategories[cat].limit;

      nextCategories[cat] = {
        ...nextCategories[cat],
        limit: resolvedLimit,
      };
      if (typeof resolvedLimit === 'number') {
        totalLimit += resolvedLimit;
      }
    }

    if (totalLimit > MAX_BUDGET_LIMIT) {
      throw new Error(
        'Total gabungan batas anggaran bulanan tidak boleh melebihi Rp 1.000.000.000.000.'
      );
    }

    tx.set(budgetRef, {
      monthKey,
      totalLimit,
      totalSpent: current.totalSpent,
      totalIncome: current.totalIncome,
      categories: nextCategories,
      createdAt:
        snap.exists() && snap.data().createdAt ? snap.data().createdAt : now,
      updatedAt: now,
    });
  });
}
