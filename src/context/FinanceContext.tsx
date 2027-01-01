import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  reconcileBudgetWithTransactions,
  saveMonthlyBudgetLimits,
  subscribeMonthlyBudget,
  syncDriftedMonthlyBudgetIfNeeded,
} from '../services/budgetService';
import {
  createSavingGoal,
  depositToSavingGoal,
  subscribeSavingGoals,
} from '../services/goalService';
import {
  applyBudgetLimitOverride,
  applyPendingOpsOverlay,
  enqueueOfflineOp,
  flushOfflineQueue,
  isOfflineNetworkError,
  listPendingOfflineOps,
  mergeTransactionsWithPending,
  type OfflineOpPayload,
  type PendingOfflineOp,
} from '../services/offlineQueue';
import {
  editTransaction,
  recordTransaction,
  removeTransaction,
  subscribeRecentTransactions,
  subscribeTransactionsForMonths,
} from '../services/transactionService';
import {
  createWallet,
  removeWallet,
  subscribeWallets,
  transferWalletBalance,
} from '../services/walletService';
import {
  createEmptyBudget,
  type Budget,
  type CreateGoalInput,
  type CreateTransactionInput,
  type CreateWalletInput,
  type ExpenseCategory,
  type GoalDepositInput,
  type SavingGoal,
  type Transaction,
  type TransferBalanceInput,
  type UpdateTransactionInput,
  type Wallet,
} from '../types/finance';
import { getPreviousMonthKey, toLocalMonthKey } from '../utils/dateGrouping';
import {
  validatePositiveNominal,
  validateTransferRequest,
} from '../utils/formatCurrency';
import { useAuth } from './AuthContext';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface FinanceContextValue {
  wallets: Wallet[];
  recentTransactions: Transaction[];
  currentBudget: Budget;
  previousBudget: Budget;
  savingGoals: SavingGoal[];
  pendingOps: PendingOfflineOp[];
  currentMonthKey: string;
  loadingData: boolean;
  dataError: string | null;
  isOffline: boolean;
  toasts: ToastMessage[];
  retryListeners: () => void;
  pushToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  addWallet: (input: CreateWalletInput) => Promise<void>;
  deleteWalletById: (walletId: string) => Promise<void>;
  transferFunds: (input: TransferBalanceInput) => Promise<void>;
  addTransaction: (input: CreateTransactionInput) => Promise<void>;
  updateTransactionById: (
    txId: string,
    input: UpdateTransactionInput
  ) => Promise<void>;
  deleteTransactionById: (txId: string) => Promise<void>;
  updateCategoryLimits: (
    monthKey: string,
    limits: Partial<Record<ExpenseCategory, number | null>>
  ) => Promise<void>;
  addGoal: (input: CreateGoalInput) => Promise<void>;
  depositGoal: (input: GoalDepositInput) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);
const MAX_RUPIAH_AMOUNT = 1_000_000_000_000;
const ALLOWED_WALLET_TYPES = new Set(['bank', 'ewallet', 'cash']);
const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function makeOfflineTempId(prefix: string): string {
  return `offline_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const { user, syncDisplayNameLocally, syncProfileLocally } = useAuth();
  const [currentMonthKey, setCurrentMonthKey] = useState<string>(() =>
    toLocalMonthKey(new Date())
  );
  const previousMonthKey = useMemo(
    () => getPreviousMonthKey(currentMonthKey),
    [currentMonthKey]
  );

  useEffect(() => {
    const syncMonthKey = () => {
      const latest = toLocalMonthKey(new Date());
      setCurrentMonthKey((prev) => (prev === latest ? prev : latest));
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncMonthKey();
      }
    };
    window.addEventListener('focus', syncMonthKey);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = window.setInterval(syncMonthKey, 60 * 60 * 1000);
    return () => {
      window.removeEventListener('focus', syncMonthKey);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  const [rawWallets, setRawWallets] = useState<Wallet[]>([]);
  const [rawRecentTransactions, setRawRecentTransactions] = useState<
    Transaction[]
  >([]);
  const [rawMonthlySummaryTransactions, setRawMonthlySummaryTransactions] =
    useState<Transaction[]>([]);
  const [rawCurrentBudgetDoc, setRawCurrentBudgetDoc] = useState<Budget>(() =>
    createEmptyBudget(currentMonthKey)
  );
  const [rawPreviousBudgetDoc, setRawPreviousBudgetDoc] = useState<Budget>(() =>
    createEmptyBudget(previousMonthKey)
  );
  const [budgetSummaryReady, setBudgetSummaryReady] = useState<{
    currentDoc: boolean;
    previousDoc: boolean;
    txReady: boolean;
  }>({ currentDoc: false, previousDoc: false, txReady: false });
  const syncedBudgetFingerprintsRef = useRef<Set<string>>(new Set());
  const [rawSavingGoals, setRawSavingGoals] = useState<SavingGoal[]>([]);
  const [pendingOps, setPendingOps] = useState<PendingOfflineOp[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const syncDisplayNameRef = useRef(syncDisplayNameLocally);
  syncDisplayNameRef.current = syncDisplayNameLocally;
  const syncProfileRef = useRef(syncProfileLocally);
  syncProfileRef.current = syncProfileLocally;

  const syncOfflineQueueNow = useCallback(async (uid: string) => {
    const count = await flushOfflineQueue(uid, {
      onDisplayNameSynced: (cleanName) => {
        syncDisplayNameRef.current?.(cleanName);
      },
      onProfileSynced: (saved) => {
        syncProfileRef.current?.(saved);
      },
    });
    const remaining = await listPendingOfflineOps(uid);
    if (count > 0 || remaining.length === 0) {
      setPendingOps((prev) =>
        prev.length === 0 && remaining.length === 0 ? prev : remaining
      );
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      if (user?.uid) {
        void syncOfflineQueueNow(user.uid);
      }
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user?.uid, syncOfflineQueueNow]);

  useEffect(() => {
    if (!user?.uid) {
      setPendingOps((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    let cancelled = false;
    void listPendingOfflineOps(user.uid).then((ops) => {
      if (cancelled) return;
      setPendingOps((prev) =>
        prev.length === 0 && ops.length === 0 ? prev : ops
      );
      if (
        ops.length > 0 &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        void syncOfflineQueueNow(user.uid);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.uid, syncOfflineQueueNow]);

  const dismissToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'success') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      const timerId = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
      toastTimersRef.current.set(id, timerId);
    },
    []
  );

  useEffect(() => {
    if (!user) {
      setRawWallets([]);
      setRawRecentTransactions([]);
      setRawMonthlySummaryTransactions([]);
      setRawCurrentBudgetDoc(createEmptyBudget(currentMonthKey));
      setRawPreviousBudgetDoc(createEmptyBudget(previousMonthKey));
      setBudgetSummaryReady({
        currentDoc: false,
        previousDoc: false,
        txReady: false,
      });
      setRawSavingGoals([]);
      setLoadingData(false);
      setDataError(null);
      return;
    }

    setLoadingData(true);
    setDataError(null);
    setBudgetSummaryReady({
      currentDoc: false,
      previousDoc: false,
      txReady: false,
    });

    let loadedSlices = 0;
    const markSliceReady = () => {
      loadedSlices += 1;
      if (loadedSlices >= 5) {
        setLoadingData(false);
      }
    };

    const handleListenerError = (err: Error) => {
      setDataError(err.message);
      setLoadingData(false);
    };

    let walletsInitialized = false;
    let txInitialized = false;
    let monthlyTxInitialized = false;
    let budgetInitialized = false;
    let goalsInitialized = false;

    const unsubWallets = subscribeWallets(
      user.uid,
      (items) => {
        setRawWallets(items);
        if (!walletsInitialized) {
          walletsInitialized = true;
          markSliceReady();
        }
      },
      handleListenerError
    );

    const unsubRecent = subscribeRecentTransactions(
      user.uid,
      12,
      (items) => {
        setRawRecentTransactions(items);
        if (!txInitialized) {
          txInitialized = true;
          markSliceReady();
        }
      },
      handleListenerError
    );

    const unsubMonthlyTransactions = subscribeTransactionsForMonths(
      user.uid,
      [previousMonthKey, currentMonthKey],
      (items) => {
        setRawMonthlySummaryTransactions(items);
        setBudgetSummaryReady((prev) =>
          prev.txReady ? prev : { ...prev, txReady: true }
        );
        if (!monthlyTxInitialized) {
          monthlyTxInitialized = true;
          markSliceReady();
        }
      },
      handleListenerError
    );

    const unsubBudget = subscribeMonthlyBudget(
      user.uid,
      currentMonthKey,
      (budget) => {
        setRawCurrentBudgetDoc(budget);
        setBudgetSummaryReady((prev) =>
          prev.currentDoc ? prev : { ...prev, currentDoc: true }
        );
        if (!budgetInitialized) {
          budgetInitialized = true;
          markSliceReady();
        }
      },
      handleListenerError
    );

    const unsubPreviousBudget = subscribeMonthlyBudget(
      user.uid,
      previousMonthKey,
      (budget) => {
        setRawPreviousBudgetDoc(budget);
        setBudgetSummaryReady((prev) =>
          prev.previousDoc ? prev : { ...prev, previousDoc: true }
        );
      },
      () => {}
    );

    const unsubGoals = subscribeSavingGoals(
      user.uid,
      (goals) => {
        setRawSavingGoals(goals);
        if (!goalsInitialized) {
          goalsInitialized = true;
          markSliceReady();
        }
      },
      handleListenerError
    );

    return () => {
      unsubWallets();
      unsubRecent();
      unsubMonthlyTransactions();
      unsubBudget();
      unsubPreviousBudget();
      unsubGoals();
    };
  }, [user, currentMonthKey, previousMonthKey, reloadNonce]);

  const overlay = useMemo(
    () =>
      applyPendingOpsOverlay(
        rawWallets,
        rawRecentTransactions,
        rawSavingGoals,
        pendingOps
      ),
    [rawWallets, rawRecentTransactions, rawSavingGoals, pendingOps]
  );

  const wallets = overlay.wallets;
  const recentTransactions = useMemo(
    () => overlay.transactions.slice(0, 12),
    [overlay.transactions]
  );
  const savingGoals = overlay.savingGoals;

  const effectiveMonthlySummaryTransactions = useMemo(
    () =>
      mergeTransactionsWithPending(rawMonthlySummaryTransactions, pendingOps, [
        previousMonthKey,
        currentMonthKey,
      ]),
    [
      rawMonthlySummaryTransactions,
      pendingOps,
      previousMonthKey,
      currentMonthKey,
    ]
  );

  const rawCurrentBudget = useMemo(
    () =>
      applyBudgetLimitOverride(
        rawCurrentBudgetDoc,
        overlay.budgetLimitOverrides[currentMonthKey]
      ),
    [rawCurrentBudgetDoc, overlay.budgetLimitOverrides, currentMonthKey]
  );

  const rawPreviousBudget = useMemo(
    () =>
      applyBudgetLimitOverride(
        rawPreviousBudgetDoc,
        overlay.budgetLimitOverrides[previousMonthKey]
      ),
    [rawPreviousBudgetDoc, overlay.budgetLimitOverrides, previousMonthKey]
  );

  const currentBudget = useMemo(
    () =>
      reconcileBudgetWithTransactions(
        rawCurrentBudget,
        effectiveMonthlySummaryTransactions
      ),
    [rawCurrentBudget, effectiveMonthlySummaryTransactions]
  );

  const previousBudget = useMemo(
    () =>
      reconcileBudgetWithTransactions(
        rawPreviousBudget,
        effectiveMonthlySummaryTransactions
      ),
    [rawPreviousBudget, effectiveMonthlySummaryTransactions]
  );

  useEffect(() => {
    if (!user || !budgetSummaryReady.txReady) return;
    if (isOffline || pendingOps.length > 0) return;
    if (budgetSummaryReady.currentDoc) {
      void syncDriftedMonthlyBudgetIfNeeded(
        user.uid,
        rawCurrentBudget,
        currentBudget,
        syncedBudgetFingerprintsRef.current
      );
    }
    if (budgetSummaryReady.previousDoc) {
      void syncDriftedMonthlyBudgetIfNeeded(
        user.uid,
        rawPreviousBudget,
        previousBudget,
        syncedBudgetFingerprintsRef.current
      );
    }
  }, [
    user,
    isOffline,
    pendingOps.length,
    budgetSummaryReady,
    rawCurrentBudget,
    currentBudget,
    rawPreviousBudget,
    previousBudget,
  ]);

  const retryListeners = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const queueSilently = useCallback(
    async (uid: string, payload: OfflineOpPayload) => {
      const record = await enqueueOfflineOp(uid, payload);
      setPendingOps((prev) => [...prev, record]);
    },
    []
  );

  const isCurrentlyOffline = () =>
    typeof navigator !== 'undefined' && navigator.onLine === false;

  const addWallet = useCallback(
    async (input: CreateWalletInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      const cleanName = input.name.trim();
      if (!cleanName) throw new Error('Nama dompet wajib diisi.');
      if (cleanName.length > 80) {
        throw new Error('Nama dompet maksimal 80 karakter.');
      }
      if (!ALLOWED_WALLET_TYPES.has(input.type)) {
        throw new Error('Tipe dompet tidak valid.');
      }
      const rawInitial = Number.isFinite(input.initialBalance)
        ? Math.round(input.initialBalance)
        : 0;
      if (rawInitial < 0 || rawInitial > MAX_RUPIAH_AMOUNT) {
        throw new Error(
          'Saldo awal berada di luar batas nominal yang diizinkan.'
        );
      }

      if (isCurrentlyOffline()) {
        await queueSilently(user.uid, {
          kind: 'addWallet',
          tempId: makeOfflineTempId('wallet'),
          input,
        });
        pushToast(`Dompet ${cleanName} berhasil ditambahkan.`);
        return;
      }

      try {
        await createWallet(user.uid, input);
        pushToast(`Dompet ${cleanName} berhasil ditambahkan.`);
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, {
            kind: 'addWallet',
            tempId: makeOfflineTempId('wallet'),
            input,
          });
          pushToast(`Dompet ${cleanName} berhasil ditambahkan.`);
          return;
        }
        throw err;
      }
    },
    [user, pushToast, queueSilently]
  );

  const deleteWalletById = useCallback(
    async (walletId: string) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      if (!walletId.trim() || walletId.length > 128) {
        throw new Error('Identitas dompet tidak valid.');
      }

      if (isCurrentlyOffline() || walletId.startsWith('offline_')) {
        await queueSilently(user.uid, { kind: 'deleteWallet', walletId });
        pushToast('Dompet dihapus.', 'info');
        return;
      }

      try {
        await removeWallet(user.uid, walletId);
        pushToast('Dompet dihapus.', 'info');
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, { kind: 'deleteWallet', walletId });
          pushToast('Dompet dihapus.', 'info');
          return;
        }
        throw err;
      }
    },
    [user, pushToast, queueSilently]
  );

  const transferFunds = useCallback(
    async (input: TransferBalanceInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      const basicError = validateTransferRequest(
        input.fromWalletId,
        input.toWalletId,
        input.amount
      );
      if (basicError) throw new Error(basicError);

      const fromWallet = wallets.find((w) => w.id === input.fromWalletId);
      const toWallet = wallets.find((w) => w.id === input.toWalletId);
      if (!fromWallet || !toWallet) {
        throw new Error('Dompet asal atau tujuan tidak ditemukan.');
      }
      const amount = Math.round(input.amount);
      if (fromWallet.balance < amount) {
        throw new Error(
          'Saldo dompet asal tidak mencukupi untuk pindah saldo ini.'
        );
      }

      const occurredAtIso = (input.occurredAt || new Date()).toISOString();
      const hasTempWallet =
        input.fromWalletId.startsWith('offline_') ||
        input.toWalletId.startsWith('offline_');

      if (isCurrentlyOffline() || hasTempWallet) {
        await queueSilently(user.uid, {
          kind: 'transferFunds',
          tempId: makeOfflineTempId('tx'),
          input: {
            fromWalletId: input.fromWalletId,
            toWalletId: input.toWalletId,
            amount,
            note: input.note,
            occurredAtIso,
          },
        });
        pushToast(`${fromWallet.name} → ${toWallet.name} tercatat di Riwayat Transaksi.`);
        return;
      }

      try {
        await transferWalletBalance(user.uid, input);
        pushToast(`${fromWallet.name} → ${toWallet.name} tercatat di Riwayat Transaksi.`);
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, {
            kind: 'transferFunds',
            tempId: makeOfflineTempId('tx'),
            input: {
              fromWalletId: input.fromWalletId,
              toWalletId: input.toWalletId,
              amount,
              note: input.note,
              occurredAtIso,
            },
          });
          pushToast(`${fromWallet.name} → ${toWallet.name} tercatat di Riwayat Transaksi.`);
          return;
        }
        throw err;
      }
    },
    [user, wallets, pushToast, queueSilently]
  );

  const addTransaction = useCallback(
    async (input: CreateTransactionInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      const validationError = validatePositiveNominal(input.amount);
      if (validationError) throw new Error(validationError);
      if (!input.walletId || input.walletId.length > 128) {
        throw new Error('Pilih sumber dompet terlebih dulu.');
      }
      if (!input.category.trim() || input.category.trim().length > 60) {
        throw new Error(
          'Kategori transaksi wajib diisi (maksimal 60 karakter).'
        );
      }

      const payload: OfflineOpPayload = {
        kind: 'addTransaction',
        tempId: makeOfflineTempId('tx'),
        input: {
          type: input.type,
          amount: Math.round(input.amount),
          walletId: input.walletId,
          category: input.category,
          note: input.note,
          occurredAtIso: input.occurredAt.toISOString(),
        },
      };

      if (isCurrentlyOffline() || input.walletId.startsWith('offline_')) {
        await queueSilently(user.uid, payload);
        pushToast('Transaksi tersimpan.');
        return;
      }

      try {
        await recordTransaction(user.uid, input);
        pushToast('Transaksi tersimpan.');
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, payload);
          pushToast('Transaksi tersimpan.');
          return;
        }
        throw err;
      }
    },
    [user, pushToast, queueSilently]
  );

  const updateTransactionById = useCallback(
    async (txId: string, input: UpdateTransactionInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      const validationError = validatePositiveNominal(input.amount);
      if (validationError) throw new Error(validationError);
      if (!input.walletId || input.walletId.length > 128) {
        throw new Error('Pilih sumber dompet terlebih dulu.');
      }

      const existingMatch =
        recentTransactions.find((t) => t.id === txId) ||
        effectiveMonthlySummaryTransactions.find((t) => t.id === txId);

      const payload: OfflineOpPayload = {
        kind: 'updateTransaction',
        txId,
        input: {
          type: input.type,
          amount: Math.round(input.amount),
          walletId: input.walletId,
          category: input.category,
          note: input.note,
          occurredAtIso: input.occurredAt.toISOString(),
        },
        prevSnapshot: existingMatch
          ? {
              type: existingMatch.type,
              amount: existingMatch.amount,
              walletId: existingMatch.walletId,
              targetWalletId: existingMatch.targetWalletId,
            }
          : undefined,
      };

      if (
        isCurrentlyOffline() ||
        txId.startsWith('offline_') ||
        input.walletId.startsWith('offline_')
      ) {
        await queueSilently(user.uid, payload);
        pushToast('Perubahan transaksi tersimpan.');
        return;
      }

      try {
        await editTransaction(user.uid, txId, input);
        pushToast('Perubahan transaksi tersimpan.');
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, payload);
          pushToast('Perubahan transaksi tersimpan.');
          return;
        }
        throw err;
      }
    },
    [
      user,
      recentTransactions,
      effectiveMonthlySummaryTransactions,
      pushToast,
      queueSilently,
    ]
  );

  const deleteTransactionById = useCallback(
    async (txId: string) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');

      const existingMatch =
        recentTransactions.find((t) => t.id === txId) ||
        effectiveMonthlySummaryTransactions.find((t) => t.id === txId);

      const payload: OfflineOpPayload = {
        kind: 'deleteTransaction',
        txId,
        prevSnapshot: existingMatch
          ? {
              type: existingMatch.type,
              amount: existingMatch.amount,
              walletId: existingMatch.walletId,
              targetWalletId: existingMatch.targetWalletId,
            }
          : undefined,
      };

      if (isCurrentlyOffline() || txId.startsWith('offline_')) {
        await queueSilently(user.uid, payload);
        pushToast('Transaksi dihapus dan saldo dikembalikan.', 'info');
        return;
      }

      try {
        await removeTransaction(user.uid, txId);
        pushToast('Transaksi dihapus dan saldo dikembalikan.', 'info');
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, payload);
          pushToast('Transaksi dihapus dan saldo dikembalikan.', 'info');
          return;
        }
        throw err;
      }
    },
    [
      user,
      recentTransactions,
      effectiveMonthlySummaryTransactions,
      pushToast,
      queueSilently,
    ]
  );

  const updateCategoryLimits = useCallback(
    async (
      monthKey: string,
      limits: Partial<Record<ExpenseCategory, number | null>>
    ) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      if (!MONTH_KEY_PATTERN.test(monthKey)) {
        throw new Error('Format periode bulan anggaran tidak valid.');
      }

      if (isCurrentlyOffline()) {
        await queueSilently(user.uid, {
          kind: 'updateCategoryLimits',
          monthKey,
          limits,
        });
        pushToast('Batas anggaran berhasil diperbarui.');
        return;
      }

      try {
        await saveMonthlyBudgetLimits(user.uid, monthKey, limits);
        pushToast('Batas anggaran berhasil diperbarui.');
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, {
            kind: 'updateCategoryLimits',
            monthKey,
            limits,
          });
          pushToast('Batas anggaran berhasil diperbarui.');
          return;
        }
        throw err;
      }
    },
    [user, pushToast, queueSilently]
  );

  const addGoal = useCallback(
    async (input: CreateGoalInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      const cleanTitle = input.title.trim();
      if (!cleanTitle) throw new Error('Nama target tabungan wajib diisi.');
      const amountErr = validatePositiveNominal(input.targetAmount);
      if (amountErr) throw new Error(amountErr);

      if (isCurrentlyOffline()) {
        await queueSilently(user.uid, {
          kind: 'addGoal',
          tempId: makeOfflineTempId('goal'),
          input,
        });
        pushToast(`Target "${cleanTitle}" berhasil dibuat.`);
        return;
      }

      try {
        await createSavingGoal(user.uid, input);
        pushToast(`Target "${cleanTitle}" berhasil dibuat.`);
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, {
            kind: 'addGoal',
            tempId: makeOfflineTempId('goal'),
            input,
          });
          pushToast(`Target "${cleanTitle}" berhasil dibuat.`);
          return;
        }
        throw err;
      }
    },
    [user, pushToast, queueSilently]
  );

  const depositGoal = useCallback(
    async (input: GoalDepositInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      const amountErr = validatePositiveNominal(input.amount);
      if (amountErr) throw new Error(amountErr);
      if (!input.walletId || input.walletId.length > 128) {
        throw new Error('Pilih sumber dompet untuk setoran ini.');
      }
      if (!input.goalId || input.goalId.length > 128) {
        throw new Error('Target tabungan tidak valid.');
      }

      const wallet = wallets.find((w) => w.id === input.walletId);
      if (!wallet) throw new Error('Dompet sumber tidak ditemukan.');
      if (wallet.balance < Math.round(input.amount)) {
        throw new Error('Saldo dompet sumber tidak mencukupi untuk setoran ini.');
      }

      const hasTemp =
        input.walletId.startsWith('offline_') ||
        input.goalId.startsWith('offline_');

      if (isCurrentlyOffline() || hasTemp) {
        await queueSilently(user.uid, { kind: 'depositGoal', input });
        pushToast('Setoran tabungan berhasil ditambahkan.');
        return;
      }

      try {
        await depositToSavingGoal(user.uid, input);
        pushToast('Setoran tabungan berhasil ditambahkan.');
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await queueSilently(user.uid, { kind: 'depositGoal', input });
          pushToast('Setoran tabungan berhasil ditambahkan.');
          return;
        }
        throw err;
      }
    },
    [user, wallets, pushToast, queueSilently]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      wallets,
      recentTransactions,
      currentBudget,
      previousBudget,
      savingGoals,
      pendingOps,
      currentMonthKey,
      loadingData,
      dataError,
      isOffline,
      toasts,
      retryListeners,
      pushToast,
      dismissToast,
      addWallet,
      deleteWalletById,
      transferFunds,
      addTransaction,
      updateTransactionById,
      deleteTransactionById,
      updateCategoryLimits,
      addGoal,
      depositGoal,
    }),
    [
      wallets,
      recentTransactions,
      currentBudget,
      previousBudget,
      savingGoals,
      pendingOps,
      currentMonthKey,
      loadingData,
      dataError,
      isOffline,
      toasts,
      retryListeners,
      pushToast,
      dismissToast,
      addWallet,
      deleteWalletById,
      transferFunds,
      addTransaction,
      updateTransactionById,
      deleteTransactionById,
      updateCategoryLimits,
      addGoal,
      depositGoal,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance harus dipanggil di dalam FinanceProvider.');
  }
  return ctx;
}
