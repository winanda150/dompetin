import {
  Timestamp,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  createEmptyBudget,
  isExpenseCategory,
  type CreateTransactionInput,
  type Transaction,
  type UpdateTransactionInput,
} from '../types/finance';
import { toLocalMonthKey } from '../utils/dateGrouping';
import { validatePositiveNominal } from '../utils/formatCurrency';
import {
  normalizeBudget,
  normalizeTransaction,
  normalizeWallet,
} from './schemaValidators';
import {
  buildSubcollectionEntriesFromDocs,
  syncMissingSubcollectionDocs,
} from './schemaBackfill';

function backfillTransactionsSnapshot(
  uid: string,
  docs: ReadonlyArray<{ id: string; data: () => Record<string, unknown> }>,
  fromCache?: boolean
): void {
  if (fromCache || docs.length === 0) return;
  const entries = buildSubcollectionEntriesFromDocs('transactions', docs);
  if (entries.length > 0) {
    void syncMissingSubcollectionDocs(uid, 'transactions', entries);
  }
}

export const TRANSACTIONS_PAGE_SIZE = 10;
const MAX_RUPIAH_LIMIT = 1_000_000_000_000;

function validateTransactionPayloadFields(input: {
  type: 'expense' | 'income';
  walletId: string;
  category: string;
  note?: string;
  occurredAt: Date;
}): void {
  if (input.type !== 'expense' && input.type !== 'income') {
    throw new Error('Jenis transaksi tidak valid.');
  }
  if (!input.walletId || input.walletId.length > 128) {
    throw new Error('Pilih sumber dompet terlebih dulu.');
  }
  const cleanCategory = input.category.trim();
  if (!cleanCategory || cleanCategory.length > 60) {
    throw new Error('Kategori transaksi wajib diisi (maksimal 60 karakter).');
  }
  const cleanNote = input.note?.trim() || '';
  if (cleanNote.length > 280) {
    throw new Error('Catatan transaksi maksimal 280 karakter.');
  }
  if (!(input.occurredAt instanceof Date) || Number.isNaN(input.occurredAt.getTime())) {
    throw new Error('Tanggal transaksi tidak valid.');
  }
}

export interface PaginatedTransactionsResult {
  items: Transaction[];
  hasMore: boolean;
  cursor: QueryDocumentSnapshot | null;
}

export function subscribeRecentTransactions(
  uid: string,
  maxItems: number,
  onNext: (items: Transaction[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const q = query(
    collection(db, 'users', uid, 'transactions'),
    orderBy('occurredAt', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snap) => {
      onNext(snap.docs.map((d) => normalizeTransaction(d.id, d.data())));
      backfillTransactionsSnapshot(uid, snap.docs, snap.metadata?.fromCache);
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat transaksi terbaru.'));
    }
  );
}

/**
 * Memuat 10 transaksi terbaru untuk monthKey aktif secara real-time (onSnapshot).
 * Mengambil limit(pageSize + 1) agar dapat mendeteksi apakah tombol "Muat lebih banyak" diperlukan.
 */
export function subscribeFirstTransactionsPage(
  uid: string,
  monthKey: string,
  onNext: (result: PaginatedTransactionsResult) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('monthKey', '==', monthKey),
    orderBy('occurredAt', 'desc'),
    limit(TRANSACTIONS_PAGE_SIZE + 1)
  );

  return onSnapshot(
    q,
    (snap) => {
      const hasMore = snap.docs.length > TRANSACTIONS_PAGE_SIZE;
      const pageDocs = hasMore
        ? snap.docs.slice(0, TRANSACTIONS_PAGE_SIZE)
        : snap.docs;
      const lastDoc =
        pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
      onNext({
        items: pageDocs.map((d) => normalizeTransaction(d.id, d.data())),
        hasMore,
        cursor: hasMore ? lastDoc : null,
      });
      backfillTransactionsSnapshot(uid, pageDocs, snap.metadata?.fromCache);
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat riwayat transaksi.'));
    }
  );
}

export async function fetchNextTransactionsPage(
  uid: string,
  monthKey: string,
  cursor: QueryDocumentSnapshot
): Promise<PaginatedTransactionsResult> {
  if (!db) {
    throw new Error('Cursor halaman berikutnya tidak valid.');
  }

  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('monthKey', '==', monthKey),
    orderBy('occurredAt', 'desc'),
    startAfter(cursor),
    limit(TRANSACTIONS_PAGE_SIZE + 1)
  );

  const snap = await getDocs(q);
  const hasMore = snap.docs.length > TRANSACTIONS_PAGE_SIZE;
  const pageDocs = hasMore
    ? snap.docs.slice(0, TRANSACTIONS_PAGE_SIZE)
    : snap.docs;
  const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
  backfillTransactionsSnapshot(uid, pageDocs, snap.metadata?.fromCache);

  return {
    items: pageDocs.map((d) => normalizeTransaction(d.id, d.data())),
    hasMore,
    cursor: hasMore ? lastDoc : null,
  };
}

export function subscribeWalletMutations(
  uid: string,
  walletId: string,
  onNext: (items: Transaction[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('walletId', '==', walletId),
    orderBy('occurredAt', 'desc'),
    limit(15)
  );

  return onSnapshot(
    q,
    (snap) => {
      onNext(snap.docs.map((d) => normalizeTransaction(d.id, d.data())));
      backfillTransactionsSnapshot(uid, snap.docs, snap.metadata?.fromCache);
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat mutasi dompet.'));
    }
  );
}

/**
 * Memantau seluruh transaksi pada daftar monthKey tertentu secara real-time
 * agar rekap pengeluaran/pemasukan dan anggaran per kategori selalu sinkron
 * dengan dokumen transaksi di Firestore.
 */
export function subscribeTransactionsForMonths(
  uid: string,
  monthKeys: string[],
  onNext: (items: Transaction[]) => void,
  onError: (err: Error) => void
): () => void {
  const uniqueMonths = Array.from(
    new Set(monthKeys.filter((key) => /^\d{4}-\d{2}$/.test(key)))
  );
  if (uniqueMonths.length === 0) {
    onNext([]);
    return () => {};
  }
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('monthKey', 'in', uniqueMonths.slice(0, 30))
  );

  return onSnapshot(
    q,
    (snap) => {
      onNext(snap.docs.map((d) => normalizeTransaction(d.id, d.data())));
      backfillTransactionsSnapshot(uid, snap.docs, snap.metadata?.fromCache);
    },
    (err) => {
      onError(
        new Error(err.message || 'Gagal memuat ringkasan transaksi bulanan.')
      );
    }
  );
}

export async function recordTransaction(
  uid: string,
  input: CreateTransactionInput
): Promise<string> {
  const validationError = validatePositiveNominal(input.amount);
  if (validationError) {
    throw new Error(validationError);
  }
  validateTransactionPayloadFields(input);

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const amount = Math.round(input.amount);
  const monthKey = toLocalMonthKey(input.occurredAt);
  const occurredTimestamp = Timestamp.fromDate(input.occurredAt);
  const now = Timestamp.now();
  const createdTimestamp =
    input.createdAt instanceof Date && !Number.isNaN(input.createdAt.getTime())
      ? Timestamp.fromDate(input.createdAt)
      : now;
  const txRef = doc(collection(firestore, 'users', uid, 'transactions'));

  await runTransaction(firestore, async (tx) => {
    const walletRef = doc(firestore, 'users', uid, 'wallets', input.walletId);
    const budgetRef = doc(firestore, 'users', uid, 'budgets', monthKey);

    const [walletSnap, budgetSnap] = await Promise.all([
      tx.get(walletRef),
      tx.get(budgetRef),
    ]);

    if (!walletSnap.exists()) {
      throw new Error('Dompet yang dipilih tidak ditemukan.');
    }

    const wallet = normalizeWallet(walletSnap.id, walletSnap.data());
    const budget = budgetSnap.exists()
      ? normalizeBudget(monthKey, budgetSnap.data())
      : createEmptyBudget(monthKey);

    const updatedBalance =
      input.type === 'expense'
        ? wallet.balance - amount
        : wallet.balance + amount;

    if (
      updatedBalance < -MAX_RUPIAH_LIMIT ||
      updatedBalance > MAX_RUPIAH_LIMIT
    ) {
      throw new Error(
        'Saldo dompet hasil transaksi melewati batas maksimum sistem.'
      );
    }

    tx.update(walletRef, {
      balance: updatedBalance,
      updatedAt: now,
    });

    const nextCategories = { ...budget.categories };
    let nextTotalSpent = budget.totalSpent;
    let nextTotalIncome = budget.totalIncome;

    if (input.type === 'expense') {
      nextTotalSpent += amount;
      const catKey = isExpenseCategory(input.category)
        ? input.category
        : 'Lainnya';
      nextCategories[catKey] = {
        ...nextCategories[catKey],
        spent: nextCategories[catKey].spent + amount,
      };
    } else {
      nextTotalIncome += amount;
    }

    if (nextTotalSpent > MAX_RUPIAH_LIMIT || nextTotalIncome > MAX_RUPIAH_LIMIT) {
      throw new Error(
        'Akumulasi arus kas bulanan melewati batas maksimum pencatatan.'
      );
    }

    tx.set(budgetRef, {
      monthKey,
      totalLimit: budget.totalLimit,
      totalSpent: nextTotalSpent,
      totalIncome: nextTotalIncome,
      categories: nextCategories,
      createdAt:
        budgetSnap.exists() && budgetSnap.data().createdAt
          ? budgetSnap.data().createdAt
          : now,
      updatedAt: now,
    });

    tx.set(txRef, {
      type: input.type,
      amount,
      walletId: input.walletId,
      targetWalletId: null,
      category: input.category.trim(),
      note: input.note?.trim() || null,
      goalId: null,
      occurredAt: occurredTimestamp,
      monthKey,
      createdAt: createdTimestamp,
    });
  });

  return txRef.id;
}

export async function editTransaction(
  uid: string,
  txId: string,
  input: UpdateTransactionInput
): Promise<void> {
  const validationError = validatePositiveNominal(input.amount);
  if (validationError) {
    throw new Error(validationError);
  }
  validateTransactionPayloadFields(input);

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const newAmount = Math.round(input.amount);
  const newMonthKey = toLocalMonthKey(input.occurredAt);
  const now = Timestamp.now();

  await runTransaction(firestore, async (tx) => {
    const txRef = doc(firestore, 'users', uid, 'transactions', txId);
    const txSnap = await tx.get(txRef);
    if (!txSnap.exists()) {
      throw new Error('Transaksi tidak ditemukan.');
    }

    const rawExisting = txSnap.data();
    const existing = normalizeTransaction(txSnap.id, rawExisting);
    if (existing.type === 'transfer') {
      throw new Error(
        'Transaksi pindah saldo hanya dapat dihapus lalu dicatat ulang.'
      );
    }

    const oldWalletRef = doc(
      firestore,
      'users',
      uid,
      'wallets',
      existing.walletId
    );
    const newWalletRef = doc(
      firestore,
      'users',
      uid,
      'wallets',
      input.walletId
    );
    const sameWallet = existing.walletId === input.walletId;

    const oldBudgetRef = doc(
      firestore,
      'users',
      uid,
      'budgets',
      existing.monthKey
    );
    const newBudgetRef = doc(firestore, 'users', uid, 'budgets', newMonthKey);
    const sameMonth = existing.monthKey === newMonthKey;

    const oldWalletSnap = await tx.get(oldWalletRef);
    const newWalletSnap = sameWallet
      ? oldWalletSnap
      : await tx.get(newWalletRef);

    const oldBudgetSnap = await tx.get(oldBudgetRef);
    const newBudgetSnap = sameMonth
      ? oldBudgetSnap
      : await tx.get(newBudgetRef);

    if (!newWalletSnap.exists()) {
      throw new Error('Dompet tujuan tidak ditemukan.');
    }

    if (sameWallet && oldWalletSnap.exists()) {
      const wallet = normalizeWallet(oldWalletSnap.id, oldWalletSnap.data());
      const reverted =
        existing.type === 'expense'
          ? wallet.balance + existing.amount
          : wallet.balance - existing.amount;
      const finalBalance =
        input.type === 'expense' ? reverted - newAmount : reverted + newAmount;
      tx.update(oldWalletRef, { balance: finalBalance, updatedAt: now });
    } else {
      if (oldWalletSnap.exists()) {
        const oldWallet = normalizeWallet(
          oldWalletSnap.id,
          oldWalletSnap.data()
        );
        const restored =
          existing.type === 'expense'
            ? oldWallet.balance + existing.amount
            : oldWallet.balance - existing.amount;
        tx.update(oldWalletRef, { balance: restored, updatedAt: now });
      }
      const newWallet = normalizeWallet(newWalletSnap.id, newWalletSnap.data());
      const updated =
        input.type === 'expense'
          ? newWallet.balance - newAmount
          : newWallet.balance + newAmount;
      tx.update(newWalletRef, { balance: updated, updatedAt: now });
    }

    const applyReverseOnBudget = (base: ReturnType<typeof createEmptyBudget>) => {
      const categories = { ...base.categories };
      let totalSpent = base.totalSpent;
      let totalIncome = base.totalIncome;

      if (existing.type === 'expense') {
        totalSpent = Math.max(0, totalSpent - existing.amount);
        const oldCat = isExpenseCategory(existing.category)
          ? existing.category
          : 'Lainnya';
        categories[oldCat] = {
          ...categories[oldCat],
          spent: Math.max(0, categories[oldCat].spent - existing.amount),
        };
      } else {
        totalIncome = Math.max(0, totalIncome - existing.amount);
      }

      return { ...base, totalSpent, totalIncome, categories };
    };

    const applyNewOnBudget = (base: ReturnType<typeof createEmptyBudget>) => {
      const categories = { ...base.categories };
      let totalSpent = base.totalSpent;
      let totalIncome = base.totalIncome;

      if (input.type === 'expense') {
        totalSpent += newAmount;
        const newCat = isExpenseCategory(input.category)
          ? input.category
          : 'Lainnya';
        categories[newCat] = {
          ...categories[newCat],
          spent: categories[newCat].spent + newAmount,
        };
      } else {
        totalIncome += newAmount;
      }

      return { ...base, totalSpent, totalIncome, categories };
    };

    if (sameMonth) {
      const startBudget = oldBudgetSnap.exists()
        ? normalizeBudget(existing.monthKey, oldBudgetSnap.data())
        : createEmptyBudget(existing.monthKey);
      const finalBudget = applyNewOnBudget(applyReverseOnBudget(startBudget));
      tx.set(oldBudgetRef, {
        monthKey: existing.monthKey,
        totalLimit: finalBudget.totalLimit,
        totalSpent: finalBudget.totalSpent,
        totalIncome: finalBudget.totalIncome,
        categories: finalBudget.categories,
        createdAt:
          oldBudgetSnap.exists() && oldBudgetSnap.data().createdAt
            ? oldBudgetSnap.data().createdAt
            : now,
        updatedAt: now,
      });
    } else {
      if (oldBudgetSnap.exists()) {
        const revertedOld = applyReverseOnBudget(
          normalizeBudget(existing.monthKey, oldBudgetSnap.data())
        );
        tx.set(oldBudgetRef, {
          monthKey: existing.monthKey,
          totalLimit: revertedOld.totalLimit,
          totalSpent: revertedOld.totalSpent,
          totalIncome: revertedOld.totalIncome,
          categories: revertedOld.categories,
          createdAt: oldBudgetSnap.data().createdAt || now,
          updatedAt: now,
        });
      }
      const startNew = newBudgetSnap.exists()
        ? normalizeBudget(newMonthKey, newBudgetSnap.data())
        : createEmptyBudget(newMonthKey);
      const updatedNew = applyNewOnBudget(startNew);
      tx.set(newBudgetRef, {
        monthKey: newMonthKey,
        totalLimit: updatedNew.totalLimit,
        totalSpent: updatedNew.totalSpent,
        totalIncome: updatedNew.totalIncome,
        categories: updatedNew.categories,
        createdAt:
          newBudgetSnap.exists() && newBudgetSnap.data().createdAt
            ? newBudgetSnap.data().createdAt
            : now,
        updatedAt: now,
      });
    }

    tx.set(txRef, {
      type: input.type,
      amount: newAmount,
      walletId: input.walletId,
      targetWalletId: null,
      category: input.category.trim(),
      note: input.note?.trim() || null,
      goalId:
        typeof rawExisting.goalId === 'string' || rawExisting.goalId === null
          ? rawExisting.goalId
          : null,
      occurredAt: Timestamp.fromDate(input.occurredAt),
      monthKey: newMonthKey,
      createdAt:
        rawExisting.createdAt instanceof Timestamp
          ? rawExisting.createdAt
          : Timestamp.fromDate(existing.createdAt),
      updatedAt: now,
    });
  });
}

export async function removeTransaction(
  uid: string,
  txId: string
): Promise<void> {
  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const now = Timestamp.now();

  await runTransaction(firestore, async (tx) => {
    const txRef = doc(firestore, 'users', uid, 'transactions', txId);
    const txSnap = await tx.get(txRef);
    if (!txSnap.exists()) {
      return;
    }

    const existing = normalizeTransaction(txSnap.id, txSnap.data());
    const sourceWalletRef = doc(
      firestore,
      'users',
      uid,
      'wallets',
      existing.walletId
    );
    const sourceSnap = await tx.get(sourceWalletRef);

    if (existing.type === 'transfer') {
      const targetWalletRef = existing.targetWalletId
        ? doc(firestore, 'users', uid, 'wallets', existing.targetWalletId)
        : null;
      const targetSnap = targetWalletRef ? await tx.get(targetWalletRef) : null;

      if (sourceSnap.exists()) {
        const sourceWallet = normalizeWallet(sourceSnap.id, sourceSnap.data());
        tx.update(sourceWalletRef, {
          balance: sourceWallet.balance + existing.amount,
          updatedAt: now,
        });
      }
      if (targetWalletRef && targetSnap && targetSnap.exists()) {
        const targetWallet = normalizeWallet(targetSnap.id, targetSnap.data());
        tx.update(targetWalletRef, {
          balance: targetWallet.balance - existing.amount,
          updatedAt: now,
        });
      }
    } else {
      const budgetRef = doc(
        firestore,
        'users',
        uid,
        'budgets',
        existing.monthKey
      );
      const budgetSnap = await tx.get(budgetRef);

      if (sourceSnap.exists()) {
        const sourceWallet = normalizeWallet(sourceSnap.id, sourceSnap.data());
        const restoredBalance =
          existing.type === 'expense'
            ? sourceWallet.balance + existing.amount
            : sourceWallet.balance - existing.amount;
        tx.update(sourceWalletRef, {
          balance: restoredBalance,
          updatedAt: now,
        });
      }

      if (budgetSnap.exists()) {
        const budget = normalizeBudget(existing.monthKey, budgetSnap.data());
        const nextCategories = { ...budget.categories };
        let nextSpent = budget.totalSpent;
        let nextIncome = budget.totalIncome;

        if (existing.type === 'expense') {
          nextSpent = Math.max(0, nextSpent - existing.amount);
          const catKey = isExpenseCategory(existing.category)
            ? existing.category
            : 'Lainnya';
          nextCategories[catKey] = {
            ...nextCategories[catKey],
            spent: Math.max(0, nextCategories[catKey].spent - existing.amount),
          };
        } else {
          nextIncome = Math.max(0, nextIncome - existing.amount);
        }

        tx.set(budgetRef, {
          monthKey: existing.monthKey,
          totalLimit: budget.totalLimit,
          totalSpent: nextSpent,
          totalIncome: nextIncome,
          categories: nextCategories,
          createdAt: budgetSnap.data().createdAt || now,
          updatedAt: now,
        });
      }
    }

    tx.delete(txRef);
  });
}
