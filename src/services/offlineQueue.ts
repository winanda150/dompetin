import {
  EXPENSE_CATEGORIES,
  createEmptyBudget,
  type Budget,
  type CreateGoalInput,
  type CreateTransactionInput,
  type CreateWalletInput,
  type ExpenseCategory,
  type GoalDepositInput,
  type SavingGoal,
  type Transaction,
  type TransactionType,
  type TransferBalanceInput,
  type UpdateTransactionInput,
  type Wallet,
} from '../types/finance';
import { toLocalMonthKey } from '../utils/dateGrouping';

export type OfflineOpPayload =
  | {
      kind: 'addWallet';
      tempId: string;
      input: CreateWalletInput;
    }
  | {
      kind: 'deleteWallet';
      walletId: string;
    }
  | {
      kind: 'transferFunds';
      tempId: string;
      input: Omit<TransferBalanceInput, 'occurredAt'> & { occurredAtIso: string };
    }
  | {
      kind: 'addTransaction';
      tempId: string;
      input: Omit<CreateTransactionInput, 'occurredAt'> & { occurredAtIso: string };
    }
  | {
      kind: 'updateTransaction';
      txId: string;
      input: Omit<UpdateTransactionInput, 'occurredAt'> & { occurredAtIso: string };
      prevSnapshot?: {
        type: TransactionType;
        amount: number;
        walletId: string;
        targetWalletId: string | null;
      };
    }
  | {
      kind: 'deleteTransaction';
      txId: string;
      prevSnapshot?: {
        type: TransactionType;
        amount: number;
        walletId: string;
        targetWalletId: string | null;
      };
    }
  | {
      kind: 'updateCategoryLimits';
      monthKey: string;
      limits: Partial<Record<ExpenseCategory, number | null>>;
    }
  | {
      kind: 'addGoal';
      tempId: string;
      input: CreateGoalInput;
    }
  | {
      kind: 'depositGoal';
      input: GoalDepositInput;
    }
  | {
      kind: 'updateDisplayName';
      displayName: string;
    }
  | {
      kind: 'updateUserProfile';
      displayName: string;
      birthDate: string | null;
    };

export interface PendingOfflineOp {
  id: string;
  uid: string;
  seq: number;
  createdAtMs: number;
  payload: OfflineOpPayload;
}

const DB_NAME = 'dompetin-offline-v1';
const STORE_NAME = 'pending_ops';
const DB_VERSION = 1;

const memoryFallbackStore = new Map<string, PendingOfflineOp[]>();
let seqCounter = 0;

function nextOpMeta() {
  seqCounter += 1;
  const now = Date.now();
  return {
    id: `op_${now}_${seqCounter}_${Math.random().toString(36).slice(2, 7)}`,
    seq: now * 1000 + (seqCounter % 1000),
    createdAtMs: now,
  };
}

function hasIndexedDb(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.indexedDB !== 'undefined' &&
    window.indexedDB !== null
  );
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('uid', 'uid', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB.'));
  });
}

export function isOfflineNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code: unknown }).code) : '';
  if (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    code === 'auth/network-request-failed'
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('failed to get document') ||
    msg.includes('koneksi jaringan')
  );
}

export async function listPendingOfflineOps(
  uid: string
): Promise<PendingOfflineOp[]> {
  if (!uid) return [];
  if (!hasIndexedDb()) {
    return [...(memoryFallbackStore.get(uid) || [])].sort(
      (a, b) => a.seq - b.seq
    );
  }

  try {
    const db = await openOfflineDb();
    return await new Promise<PendingOfflineOp[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const index = tx.objectStore(STORE_NAME).index('uid');
      const req = index.getAll(uid);
      req.onsuccess = () => {
        const rows = (req.result as PendingOfflineOp[]) || [];
        rows.sort((a, b) => a.seq - b.seq);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [...(memoryFallbackStore.get(uid) || [])].sort(
      (a, b) => a.seq - b.seq
    );
  }
}

export async function enqueueOfflineOp(
  uid: string,
  payload: OfflineOpPayload
): Promise<PendingOfflineOp> {
  const meta = nextOpMeta();
  const record: PendingOfflineOp = {
    id: meta.id,
    uid,
    seq: meta.seq,
    createdAtMs: meta.createdAtMs,
    payload,
  };

  if (!hasIndexedDb()) {
    const current = memoryFallbackStore.get(uid) || [];
    memoryFallbackStore.set(uid, [...current, record]);
    return record;
  }

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    const current = memoryFallbackStore.get(uid) || [];
    memoryFallbackStore.set(uid, [...current, record]);
  }
  return record;
}

export async function removeOfflineOp(uid: string, opId: string): Promise<void> {
  const mem = memoryFallbackStore.get(uid);
  if (mem) {
    memoryFallbackStore.set(
      uid,
      mem.filter((item) => item.id !== opId)
    );
  }

  if (!hasIndexedDb()) return;

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(opId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Abaikan kegagalan hapus fallback
  }
}

export async function clearOfflineQueue(uid?: string): Promise<void> {
  if (uid) {
    memoryFallbackStore.delete(uid);
  } else {
    memoryFallbackStore.clear();
  }

  if (!hasIndexedDb()) return;

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (!uid) {
        store.clear();
      } else {
        const index = store.index('uid');
        const req = index.getAllKeys(uid);
        req.onsuccess = () => {
          for (const key of req.result || []) {
            store.delete(key);
          }
        };
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Abaikan jika IndexedDB tidak tersedia
  }
}

export interface OfflineOverlayResult {
  wallets: Wallet[];
  transactions: Transaction[];
  savingGoals: SavingGoal[];
  budgetLimitOverrides: Record<
    string,
    Partial<Record<ExpenseCategory, number | null>>
  >;
}

/**
 * Menerapkan antrean mutasi lokal secara deterministik di atas snapshot Firestore
 * sehingga pengguna tetap melihat kondisi saldo, transaksi, anggaran, dan target
 * yang akurat saat sedang offline.
 */
export function applyPendingOpsOverlay(
  baseWallets: readonly Wallet[],
  baseTransactions: readonly Transaction[],
  baseGoals: readonly SavingGoal[],
  pendingOps: readonly PendingOfflineOp[]
): OfflineOverlayResult {
  if (pendingOps.length === 0) {
    return {
      wallets: [...baseWallets],
      transactions: [...baseTransactions],
      savingGoals: [...baseGoals],
      budgetLimitOverrides: {},
    };
  }

  let wallets = baseWallets.map((w) => ({ ...w }));
  let transactions = baseTransactions.map((t) => ({ ...t }));
  let savingGoals = baseGoals.map((g) => ({ ...g }));
  const budgetLimitOverrides: Record<
    string,
    Partial<Record<ExpenseCategory, number | null>>
  > = {};

  for (const op of pendingOps) {
    const p = op.payload;
    const opDate = new Date(op.createdAtMs);

    switch (p.kind) {
      case 'addWallet': {
        if (!wallets.some((w) => w.id === p.tempId)) {
          wallets.push({
            id: p.tempId,
            name: p.input.name.trim(),
            type: p.input.type,
            accountMask: p.input.accountMask?.trim() || undefined,
            balance: Math.round(p.input.initialBalance || 0),
            isActive: true,
            updatedAt: opDate,
          });
        }
        break;
      }
      case 'deleteWallet': {
        wallets = wallets.filter((w) => w.id !== p.walletId);
        break;
      }
      case 'transferFunds': {
        const amount = Math.round(p.input.amount);
        const fromW = wallets.find((w) => w.id === p.input.fromWalletId);
        const toW = wallets.find((w) => w.id === p.input.toWalletId);
        if (fromW) fromW.balance -= amount;
        if (toW) toW.balance += amount;
        const occurredAt = new Date(p.input.occurredAtIso);
        transactions.unshift({
          id: p.tempId,
          type: 'transfer',
          amount,
          walletId: p.input.fromWalletId,
          targetWalletId: p.input.toWalletId,
          category: 'Pindah Saldo',
          note:
            p.input.note?.trim() ||
            `Pindah saldo ke ${toW?.name || 'Dompet tujuan'}`,
          occurredAt,
          monthKey: toLocalMonthKey(occurredAt),
          createdAt: opDate,
        });
        break;
      }
      case 'addTransaction': {
        const amount = Math.round(p.input.amount);
        const w = wallets.find((item) => item.id === p.input.walletId);
        if (w) {
          w.balance =
            p.input.type === 'expense'
              ? w.balance - amount
              : w.balance + amount;
        }
        const occurredAt = new Date(p.input.occurredAtIso);
        transactions.unshift({
          id: p.tempId,
          type: p.input.type,
          amount,
          walletId: p.input.walletId,
          targetWalletId: null,
          category: p.input.category.trim(),
          note: p.input.note?.trim() || undefined,
          occurredAt,
          monthKey: toLocalMonthKey(occurredAt),
          createdAt: opDate,
        });
        break;
      }
      case 'updateTransaction': {
        const idx = transactions.findIndex((t) => t.id === p.txId);
        const prev = idx !== -1 ? transactions[idx] : p.prevSnapshot;
        if (prev && prev.type !== 'transfer') {
          const oldW = wallets.find((w) => w.id === prev.walletId);
          if (oldW) {
            oldW.balance =
              prev.type === 'expense'
                ? oldW.balance + prev.amount
                : oldW.balance - prev.amount;
          }
          const nextAmount = Math.round(p.input.amount);
          const newW = wallets.find((w) => w.id === p.input.walletId);
          if (newW) {
            newW.balance =
              p.input.type === 'expense'
                ? newW.balance - nextAmount
                : newW.balance + nextAmount;
          }
          const occurredAt = new Date(p.input.occurredAtIso);
          if (idx !== -1) {
            transactions[idx] = {
              ...transactions[idx],
              type: p.input.type,
              amount: nextAmount,
              walletId: p.input.walletId,
              category: p.input.category.trim(),
              note: p.input.note?.trim() || undefined,
              occurredAt,
              monthKey: toLocalMonthKey(occurredAt),
            };
          } else {
            transactions.unshift({
              id: p.txId,
              type: p.input.type,
              amount: nextAmount,
              walletId: p.input.walletId,
              targetWalletId: null,
              category: p.input.category.trim(),
              note: p.input.note?.trim() || undefined,
              occurredAt,
              monthKey: toLocalMonthKey(occurredAt),
              createdAt: opDate,
            });
          }
        }
        break;
      }
      case 'deleteTransaction': {
        const idx = transactions.findIndex((t) => t.id === p.txId);
        const prev = idx !== -1 ? transactions[idx] : p.prevSnapshot;
        if (prev) {
          if (prev.type === 'transfer') {
            const fromW = wallets.find((w) => w.id === prev.walletId);
            const toW = prev.targetWalletId
              ? wallets.find((w) => w.id === prev.targetWalletId)
              : undefined;
            if (fromW) fromW.balance += prev.amount;
            if (toW) toW.balance -= prev.amount;
          } else {
            const w = wallets.find((item) => item.id === prev.walletId);
            if (w) {
              w.balance =
                prev.type === 'expense'
                  ? w.balance + prev.amount
                  : w.balance - prev.amount;
            }
          }
        }
        if (idx !== -1) {
          transactions.splice(idx, 1);
        }
        break;
      }
      case 'updateCategoryLimits': {
        budgetLimitOverrides[p.monthKey] = {
          ...(budgetLimitOverrides[p.monthKey] || {}),
          ...p.limits,
        };
        break;
      }
      case 'addGoal': {
        if (!savingGoals.some((g) => g.id === p.tempId)) {
          savingGoals.push({
            id: p.tempId,
            title: p.input.title.trim(),
            targetAmount: Math.round(p.input.targetAmount),
            currentAmount: 0,
            deadlineLabel: p.input.deadlineLabel.trim() || 'Fleksibel',
            icon: p.input.icon || 'savings',
            updatedAt: opDate,
          });
        }
        break;
      }
      case 'depositGoal': {
        const amount = Math.round(p.input.amount);
        const w = wallets.find((item) => item.id === p.input.walletId);
        const g = savingGoals.find((item) => item.id === p.input.goalId);
        if (w) w.balance -= amount;
        if (g) g.currentAmount += amount;
        break;
      }
      case 'updateDisplayName':
      case 'updateUserProfile':
      default:
        break;
    }
  }

  wallets.sort((a, b) => b.balance - a.balance);
  transactions.sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()
  );
  savingGoals.sort((a, b) => {
    if (a.title === 'Dana Darurat') return -1;
    if (b.title === 'Dana Darurat') return 1;
    return b.updatedAt.getTime() - a.updatedAt.getTime();
  });

  return {
    wallets,
    transactions,
    savingGoals,
    budgetLimitOverrides,
  };
}

export function applyBudgetLimitOverride(
  base: Budget,
  override?: Partial<Record<ExpenseCategory, number | null>>
): Budget {
  if (!override) return base;
  const nextCategories = { ...base.categories };
  let totalLimit = 0;

  for (const cat of EXPENSE_CATEGORIES) {
    if (cat === 'Lainnya') {
      nextCategories[cat] = { ...nextCategories[cat], limit: null };
      continue;
    }
    const incoming = override[cat];
    const resolved =
      incoming !== undefined ? incoming : nextCategories[cat].limit;
    nextCategories[cat] = { ...nextCategories[cat], limit: resolved };
    if (typeof resolved === 'number') {
      totalLimit += resolved;
    }
  }

  return {
    ...base,
    totalLimit,
    categories: nextCategories,
  };
}

export function mergeTransactionsWithPending(
  baseTransactions: readonly Transaction[],
  pendingOps: readonly PendingOfflineOp[],
  allowedMonths?: readonly string[]
): Transaction[] {
  const result = applyPendingOpsOverlay([], baseTransactions, [], pendingOps);
  const monthSet = allowedMonths ? new Set(allowedMonths) : null;
  const seen = new Set<string>();
  const filtered: Transaction[] = [];

  for (const tx of result.transactions) {
    if (seen.has(tx.id)) continue;
    seen.add(tx.id);
    if (monthSet && !monthSet.has(tx.monthKey)) continue;
    filtered.push(tx);
  }
  return filtered;
}

export function createEmptyBudgetWithLimitOverride(
  monthKey: string,
  override?: Partial<Record<ExpenseCategory, number | null>>
): Budget {
  return applyBudgetLimitOverride(createEmptyBudget(monthKey), override);
}

const activeFlushes = new Map<string, Promise<number>>();

/**
 * Menyinkronkan seluruh antrean lokal ke Firebase secara berurutan (FIFO)
 * dan langsung menghapus item dari penyimpanan lokal setelah berhasil tersimpan.
 */
export async function flushOfflineQueue(
  uid: string,
  callbacks?: {
    onDisplayNameSynced?: (displayName: string) => void;
    onProfileSynced?: (profile: {
      displayName: string;
      birthDate?: string | null;
    }) => void;
    onOpRemoved?: (remainingCount: number) => void;
  }
): Promise<number> {
  if (!uid) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 0;
  }

  const existing = activeFlushes.get(uid);
  if (existing) return existing;

  const task = (async () => {
    const ops = await listPendingOfflineOps(uid);
    if (ops.length === 0) return 0;

    const [
      { createWallet, removeWallet, transferWalletBalance },
      { recordTransaction, editTransaction, removeTransaction },
      { saveMonthlyBudgetLimits },
      { createSavingGoal, depositToSavingGoal },
       authSvc,
    ] = await Promise.all([
      import('./walletService'),
      import('./transactionService'),
      import('./budgetService'),
      import('./goalService'),
      import('./authService'),
    ]);

    const idMap = new Map<string, string>();
    const mapId = (id: string) => idMap.get(id) || id;
    let syncedCount = 0;

    for (let i = 0; i < ops.length; i += 1) {
      const op = ops[i];
      const p = op.payload;

      const opCreatedAt = new Date(op.createdAtMs);

      try {
        switch (p.kind) {
          case 'addWallet': {
            const realId = await createWallet(uid, {
              ...p.input,
              createdAt: opCreatedAt,
            });
            idMap.set(p.tempId, realId);
            break;
          }
          case 'deleteWallet': {
            await removeWallet(uid, mapId(p.walletId));
            break;
          }
          case 'transferFunds': {
            await transferWalletBalance(uid, {
              ...p.input,
              fromWalletId: mapId(p.input.fromWalletId),
              toWalletId: mapId(p.input.toWalletId),
              occurredAt: new Date(p.input.occurredAtIso),
              createdAt: opCreatedAt,
            });
            break;
          }
          case 'addTransaction': {
            const realId = await recordTransaction(uid, {
              ...p.input,
              walletId: mapId(p.input.walletId),
              occurredAt: new Date(p.input.occurredAtIso),
              createdAt: opCreatedAt,
            });
            idMap.set(p.tempId, realId);
            break;
          }
          case 'updateTransaction': {
            await editTransaction(uid, mapId(p.txId), {
              ...p.input,
              walletId: mapId(p.input.walletId),
              occurredAt: new Date(p.input.occurredAtIso),
            });
            break;
          }
          case 'deleteTransaction': {
            await removeTransaction(uid, mapId(p.txId));
            break;
          }
          case 'updateCategoryLimits': {
            await saveMonthlyBudgetLimits(uid, p.monthKey, p.limits);
            break;
          }
          case 'addGoal': {
            const realId = await createSavingGoal(uid, {
              ...p.input,
              createdAt: opCreatedAt,
            });
            idMap.set(p.tempId, realId);
            break;
          }
          case 'depositGoal': {
            await depositToSavingGoal(uid, {
              ...p.input,
              goalId: mapId(p.input.goalId),
              walletId: mapId(p.input.walletId),
            });
            break;
          }
          case 'updateDisplayName': {
            const clean = await authSvc.updateUserDisplayName(
              uid,
              p.displayName
            );
            callbacks?.onDisplayNameSynced?.(clean);
            callbacks?.onProfileSynced?.({ displayName: clean });
            break;
          }
          case 'updateUserProfile': {
            if (typeof authSvc.updateUserProfile === 'function') {
              const saved = await authSvc.updateUserProfile(uid, {
                displayName: p.displayName,
                birthDate: p.birthDate,
              });
              callbacks?.onDisplayNameSynced?.(saved.displayName);
              callbacks?.onProfileSynced?.(saved);
            } else {
              const clean = await authSvc.updateUserDisplayName(
                uid,
                p.displayName
              );
              callbacks?.onDisplayNameSynced?.(clean);
              callbacks?.onProfileSynced?.({
                displayName: clean,
                birthDate: p.birthDate,
              });
            }
            break;
          }
        }

        await removeOfflineOp(uid, op.id);
        syncedCount += 1;
        callbacks?.onOpRemoved?.(ops.length - i - 1);
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          break;
        }
        // Hapus operasi yang gagal permanen agar tidak menyumbat antrean berikutnya
        await removeOfflineOp(uid, op.id);
      }
    }

    return syncedCount;
  })().finally(() => {
    activeFlushes.delete(uid);
  });

  activeFlushes.set(uid, task);
  return task;
}
