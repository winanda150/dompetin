import { Timestamp, doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  EXPENSE_CATEGORIES,
  createEmptyBudget,
  type Budget,
  type ExpenseCategory,
} from '../types/finance';
import { normalizeBudget } from './schemaValidators';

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
      onNext(normalizeBudget(monthKey, snap.data()));
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat data anggaran bulanan.'));
    }
  );
}

const MAX_BUDGET_LIMIT = 1_000_000_000_000;
const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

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
      updatedAt: now,
    });
  });
}
