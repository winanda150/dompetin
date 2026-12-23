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

export function FinanceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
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

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>(
    []
  );
  const [monthlySummaryTransactions, setMonthlySummaryTransactions] = useState<
    Transaction[]
  >([]);
  const [rawCurrentBudget, setRawCurrentBudget] = useState<Budget>(() =>
    createEmptyBudget(currentMonthKey)
  );
  const [rawPreviousBudget, setRawPreviousBudget] = useState<Budget>(() =>
    createEmptyBudget(previousMonthKey)
  );
  const [budgetSummaryReady, setBudgetSummaryReady] = useState<{
    currentDoc: boolean;
    previousDoc: boolean;
    txReady: boolean;
  }>({ currentDoc: false, previousDoc: false, txReady: false });
  const syncedBudgetFingerprintsRef = useRef<Set<string>>(new Set());
  const [savingGoals, setSavingGoals] = useState<SavingGoal[]>([]);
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

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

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
      setWallets([]);
      setRecentTransactions([]);
      setMonthlySummaryTransactions([]);
      setRawCurrentBudget(createEmptyBudget(currentMonthKey));
      setRawPreviousBudget(createEmptyBudget(previousMonthKey));
      setBudgetSummaryReady({
        currentDoc: false,
        previousDoc: false,
        txReady: false,
      });
      setSavingGoals([]);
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
        setWallets(items);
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
        setRecentTransactions(items);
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
        setMonthlySummaryTransactions(items);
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
        setRawCurrentBudget(budget);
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
        setRawPreviousBudget(budget);
        setBudgetSummaryReady((prev) =>
          prev.previousDoc ? prev : { ...prev, previousDoc: true }
        );
      },
      () => {}
    );

    const unsubGoals = subscribeSavingGoals(
      user.uid,
      (goals) => {
        setSavingGoals(goals);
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

  const currentBudget = useMemo(
    () =>
      reconcileBudgetWithTransactions(
        rawCurrentBudget,
        monthlySummaryTransactions
      ),
    [rawCurrentBudget, monthlySummaryTransactions]
  );

  const previousBudget = useMemo(
    () =>
      reconcileBudgetWithTransactions(
        rawPreviousBudget,
        monthlySummaryTransactions
      ),
    [rawPreviousBudget, monthlySummaryTransactions]
  );

  useEffect(() => {
    if (!user || !budgetSummaryReady.txReady) return;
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
    budgetSummaryReady,
    rawCurrentBudget,
    currentBudget,
    rawPreviousBudget,
    previousBudget,
  ]);

  const retryListeners = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const addWallet = useCallback(
    async (input: CreateWalletInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await createWallet(user.uid, input);
      pushToast(`Dompet ${input.name.trim()} berhasil ditambahkan.`);
    },
    [user, pushToast]
  );

  const deleteWalletById = useCallback(
    async (walletId: string) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await removeWallet(user.uid, walletId);
      pushToast('Dompet dihapus.', 'info');
    },
    [user, pushToast]
  );

  const transferFunds = useCallback(
    async (input: TransferBalanceInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await transferWalletBalance(user.uid, input);
      pushToast('Pindah saldo berhasil dicatat.');
    },
    [user, pushToast]
  );

  const addTransaction = useCallback(
    async (input: CreateTransactionInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await recordTransaction(user.uid, input);
      pushToast('Transaksi tersimpan.');
    },
    [user, pushToast]
  );

  const updateTransactionById = useCallback(
    async (txId: string, input: UpdateTransactionInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await editTransaction(user.uid, txId, input);
      pushToast('Perubahan transaksi tersimpan.');
    },
    [user, pushToast]
  );

  const deleteTransactionById = useCallback(
    async (txId: string) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await removeTransaction(user.uid, txId);
      pushToast('Transaksi dihapus dan saldo dikembalikan.', 'info');
    },
    [user, pushToast]
  );

  const updateCategoryLimits = useCallback(
    async (
      monthKey: string,
      limits: Partial<Record<ExpenseCategory, number | null>>
    ) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await saveMonthlyBudgetLimits(user.uid, monthKey, limits);
      pushToast('Batas anggaran berhasil diperbarui.');
    },
    [user, pushToast]
  );

  const addGoal = useCallback(
    async (input: CreateGoalInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await createSavingGoal(user.uid, input);
      pushToast(`Target "${input.title.trim()}" berhasil dibuat.`);
    },
    [user, pushToast]
  );

  const depositGoal = useCallback(
    async (input: GoalDepositInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dulu.');
      await depositToSavingGoal(user.uid, input);
      pushToast('Setoran tabungan berhasil ditambahkan.');
    },
    [user, pushToast]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      wallets,
      recentTransactions,
      currentBudget,
      previousBudget,
      savingGoals,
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
