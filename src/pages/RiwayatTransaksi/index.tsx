import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  EmptyStateCard,
  ErrorStateCard,
} from '../../components/DataStateViews';
import { DompetinLogoIcon } from '../../components/DompetinLogo';
import { Icon } from '../../components/Icon';
import { ModalDialog } from '../../components/ModalDialog';
import {
  PeriodPickerModal,
  PeriodTriggerButton,
} from '../../components/PeriodPickerModal';
import { PrintableRecapReport } from '../../components/PrintableRecapReport';
import { SelectInput } from '../../components/SelectInput';
import { TransactionRow } from '../../components/TransactionRow';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import {
  reconcileBudgetWithTransactions,
  subscribeMonthlyBudget,
  syncDriftedMonthlyBudgetIfNeeded,
} from '../../services/budgetService';
import {
  applyBudgetLimitOverride,
  applyPendingOpsOverlay,
  mergeTransactionsWithPending,
} from '../../services/offlineQueue';
import {
  fetchNextTransactionsPage,
  subscribeFirstTransactionsPage,
  subscribeTransactionsForMonths,
} from '../../services/transactionService';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  createEmptyBudget,
  type Budget,
  type Transaction,
} from '../../types/finance';
import {
  formatPeriodLabel,
  getMonthKeysInRange,
  groupTransactionsByDate,
  isTransactionInPeriod,
  type PeriodFilter,
} from '../../utils/dateGrouping';
import { exportTransactionsToXlsx } from '../../utils/exportRecap';
import {
  calculateNetCashflow,
  formatNominalInputDisplay,
  formatRupiah,
  formatSignedRupiah,
  parseRupiahInput,
  validatePositiveNominal,
} from '../../utils/formatCurrency';

type FilterChipType = 'all' | 'expense' | 'income' | 'transfer';
type ExportFormat = 'pdf' | 'xlsx';

export default function RiwayatTransaksiPage() {
  const { user } = useAuth();
  const {
    wallets,
    pendingOps,
    isOffline,
    currentMonthKey,
    updateTransactionById,
    deleteTransactionById,
    pushToast,
  } = useFinance();
  const { pageParams, navigateTo } = useAppNavigation();
  const initialWalletFilter = pageParams.walletId || 'all';

  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>({
    kind: 'month',
    monthKey: currentMonthKey,
  });
  const [periodModalOpen, setPeriodModalOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<FilterChipType>('all');
  const [walletFilter, setWalletFilter] = useState<string>(initialWalletFilter);

  const activeMonthKeys = useMemo(() => {
    if (periodFilter.kind === 'month') {
      return [periodFilter.monthKey];
    }
    const keys = getMonthKeysInRange(
      periodFilter.startDate,
      periodFilter.endDate
    );
    return keys.length > 0 ? keys : [currentMonthKey];
  }, [periodFilter, currentMonthKey]);

  const primaryMonthKey =
    periodFilter.kind === 'month'
      ? periodFilter.monthKey
      : activeMonthKeys[activeMonthKeys.length - 1] || currentMonthKey;

  const [firstPageItems, setFirstPageItems] = useState<Transaction[]>([]);
  const [extraItems, setExtraItems] = useState<Transaction[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const hasLoadedExtraRef = useRef<boolean>(false);

  const [rawMonthBudget, setRawMonthBudget] = useState<Budget>(() =>
    createEmptyBudget(primaryMonthKey)
  );
  const [monthTransactions, setMonthTransactions] = useState<Transaction[]>([]);
  const [monthBudgetStatus, setMonthBudgetStatus] = useState<{
    docReady: boolean;
    txReady: boolean;
  }>({ docReady: false, txReady: false });
  const syncedMonthFingerprintsRef = useRef<Set<string>>(new Set());

  const [activeTx, setActiveTx] = useState<Transaction | null>(null);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!user) return;

    setLoadingList(true);
    setListError(null);
    setExtraItems([]);
    hasLoadedExtraRef.current = false;
    setMonthBudgetStatus({ docReady: false, txReady: false });

    const isMonthMode = periodFilter.kind === 'month';
    const monthKeyForSingle = isMonthMode
      ? periodFilter.monthKey
      : primaryMonthKey;

    const unsubList = isMonthMode
      ? subscribeFirstTransactionsPage(
          user.uid,
          monthKeyForSingle,
          (res) => {
            setFirstPageItems(res.items);
            if (!hasLoadedExtraRef.current) {
              setHasMore(res.hasMore);
              setCursor(res.cursor);
            }
            setLoadingList(false);
          },
          (err) => {
            setListError(err.message);
            setLoadingList(false);
          }
        )
      : () => {};

    if (!isMonthMode) {
      setHasMore(false);
      setCursor(null);
    }

    const unsubMonthTx = subscribeTransactionsForMonths(
      user.uid,
      activeMonthKeys,
      (items) => {
        setMonthTransactions(items);
        setMonthBudgetStatus((prev) =>
          prev.txReady ? prev : { ...prev, txReady: true }
        );
        if (!isMonthMode) {
          setFirstPageItems(items);
          setLoadingList(false);
        }
      },
      (err) => {
        if (!isMonthMode) {
          setListError(err.message);
          setLoadingList(false);
        }
      }
    );

    const unsubBudget = isMonthMode
      ? subscribeMonthlyBudget(
          user.uid,
          monthKeyForSingle,
          (budget) => {
            setRawMonthBudget(budget);
            setMonthBudgetStatus((prev) =>
              prev.docReady ? prev : { ...prev, docReady: true }
            );
          },
          () => {}
        )
      : () => {};

    return () => {
      unsubList();
      unsubMonthTx();
      unsubBudget();
    };
  }, [user, periodFilter, activeMonthKeys, primaryMonthKey, reloadTick]);

  const effectivePeriodTransactions = useMemo(
    () =>
      mergeTransactionsWithPending(
        monthTransactions,
        pendingOps,
        activeMonthKeys
      ).filter((tx) => isTransactionInPeriod(tx, periodFilter)),
    [monthTransactions, pendingOps, activeMonthKeys, periodFilter]
  );

  const monthBudgetWithLimits = useMemo(() => {
    if (periodFilter.kind !== 'month') {
      return createEmptyBudget(primaryMonthKey);
    }
    const { budgetLimitOverrides } = applyPendingOpsOverlay(
      [],
      [],
      [],
      pendingOps
    );
    return applyBudgetLimitOverride(
      rawMonthBudget,
      budgetLimitOverrides[periodFilter.monthKey]
    );
  }, [rawMonthBudget, pendingOps, periodFilter, primaryMonthKey]);

  const monthBudget = useMemo(
    () =>
      reconcileBudgetWithTransactions(
        monthBudgetWithLimits,
        effectivePeriodTransactions
      ),
    [monthBudgetWithLimits, effectivePeriodTransactions]
  );

  useEffect(() => {
    if (
      periodFilter.kind !== 'month' ||
      !user ||
      !monthBudgetStatus.docReady ||
      !monthBudgetStatus.txReady
    ) {
      return;
    }
    if (isOffline || pendingOps.length > 0) {
      return;
    }
    void syncDriftedMonthlyBudgetIfNeeded(
      user.uid,
      rawMonthBudget,
      monthBudget,
      syncedMonthFingerprintsRef.current
    );
  }, [
    periodFilter.kind,
    user,
    isOffline,
    pendingOps.length,
    monthBudgetStatus,
    rawMonthBudget,
    monthBudget,
  ]);

  const handleLoadMore = async () => {
    if (
      periodFilter.kind !== 'month' ||
      !user ||
      cursor === null ||
      loadingMore
    ) {
      return;
    }
    setLoadingMore(true);
    try {
      const next = await fetchNextTransactionsPage(
        user.uid,
        periodFilter.monthKey,
        cursor
      );
      hasLoadedExtraRef.current = true;
      setExtraItems((prev) => {
        const existingIds = new Set([
          ...firstPageItems.map((i) => i.id),
          ...prev.map((i) => i.id),
        ]);
        const deduped = next.items.filter((item) => !existingIds.has(item.id));
        return [...prev, ...deduped];
      });
      setHasMore(next.hasMore);
      setCursor(next.cursor);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat halaman transaksi berikutnya.'
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const walletsMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const hasActiveLocalFilter =
    typeFilter !== 'all' ||
    walletFilter !== 'all' ||
    searchQuery.trim() !== '';

  const combinedTransactions = useMemo(() => {
    if (periodFilter.kind === 'range' || hasActiveLocalFilter) {
      return effectivePeriodTransactions;
    }
    const firstIds = new Set(firstPageItems.map((i) => i.id));
    const uniqueExtra = extraItems.filter((item) => !firstIds.has(item.id));
    return mergeTransactionsWithPending(
      [...firstPageItems, ...uniqueExtra],
      pendingOps,
      activeMonthKeys
    );
  }, [
    periodFilter.kind,
    hasActiveLocalFilter,
    effectivePeriodTransactions,
    firstPageItems,
    extraItems,
    pendingOps,
    activeMonthKeys,
  ]);

  const handleUpdateTransaction = async (
    txId: string,
    input: {
      type: 'expense' | 'income';
      amount: number;
      walletId: string;
      category: string;
      note?: string;
      occurredAt: Date;
    }
  ) => {
    await updateTransactionById(txId, input);
    setExtraItems((prev) =>
      prev.map((item) =>
        item.id === txId
          ? {
              ...item,
              type: input.type,
              amount: input.amount,
              walletId: input.walletId,
              category: input.category,
              note: input.note,
              occurredAt: input.occurredAt,
            }
          : item
      )
    );
  };

  const handleDeleteTransaction = async (txId: string) => {
    await deleteTransactionById(txId);
    setExtraItems((prev) => prev.filter((item) => item.id !== txId));
  };

  const filteredTransactions = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return combinedTransactions.filter((tx) => {
      if (typeFilter === 'expense' && tx.type !== 'expense') return false;
      if (typeFilter === 'income' && tx.type !== 'income') return false;
      if (typeFilter === 'transfer' && tx.type !== 'transfer') return false;
      if (
        walletFilter !== 'all' &&
        tx.walletId !== walletFilter &&
        tx.targetWalletId !== walletFilter
      ) {
        return false;
      }
      if (!keyword) return true;

      const walletName = walletsMap.get(tx.walletId)?.name.toLowerCase() || '';
      const targetName = tx.targetWalletId
        ? walletsMap.get(tx.targetWalletId)?.name.toLowerCase() || ''
        : '';
      const noteText = (tx.note || '').toLowerCase();
      const catText = tx.category.toLowerCase();

      return (
        noteText.includes(keyword) ||
        catText.includes(keyword) ||
        walletName.includes(keyword) ||
        targetName.includes(keyword)
      );
    });
  }, [combinedTransactions, typeFilter, walletFilter, searchQuery, walletsMap]);

  const dateGroups = useMemo(
    () => groupTransactionsByDate(filteredTransactions),
    [filteredTransactions]
  );

  const netCashflow = useMemo(
    () => calculateNetCashflow(monthBudget.totalIncome, monthBudget.totalSpent),
    [monthBudget.totalIncome, monthBudget.totalSpent]
  );

  const monthLabelLong = useMemo(
    () => formatPeriodLabel(periodFilter, { includeSameYear: true }),
    [periodFilter]
  );

  const periodContextText =
    periodFilter.kind === 'month'
      ? `bulan ${monthLabelLong}`
      : `periode ${monthLabelLong}`;

  const ownerLabel = user?.displayName || user?.email || 'Pengguna Dompetin';

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (typeFilter === 'expense') parts.push('Pengeluaran');
    else if (typeFilter === 'income') parts.push('Pemasukan');
    else if (typeFilter === 'transfer') parts.push('Transfer');
    if (walletFilter !== 'all') {
      parts.push(walletsMap.get(walletFilter)?.name || 'Dompet terpilih');
    }
    if (searchQuery.trim()) {
      parts.push(`Cari "${searchQuery.trim()}"`);
    }
    return parts.length > 0 ? parts.join(' • ') : 'Semua transaksi';
  }, [typeFilter, walletFilter, searchQuery, walletsMap]);

  const handleExportConfirm = async (format: ExportFormat) => {
    setExportOpen(false);
    if (format === 'xlsx') {
      try {
        await exportTransactionsToXlsx({
          transactions: filteredTransactions,
          wallets,
          walletsMap,
          budget: monthBudget,
          monthKey: primaryMonthKey,
          monthLabel: monthLabelLong,
          ownerLabel,
          activeFilterLabel,
        });
        pushToast(
          `Rekap Excel (${monthLabelLong}) berhasil diunduh.`,
          'success'
        );
      } catch (err) {
        pushToast(
          err instanceof Error
            ? `Gagal mengekspor Excel: ${err.message}`
            : 'Gagal mengekspor file Excel (.xlsx).',
          'error'
        );
      }
      return;
    }

    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      const prevTitle = document.title;
      document.title = `Dompetin Rekap ${monthLabelLong}`;
      window.setTimeout(() => {
        window.print();
        document.title = prevTitle;
      }, 80);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4 print:hidden lg:gap-6">
      {/* Header Kontekstual: Mobile (ikon bulat), Tablet (+ Ekspor & Catat transaksi), Desktop (Judul + Subjudul + Ekspor rekap & Catat transaksi) */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 lg:hidden">
          <DompetinLogoIcon size={40} className="h-9 w-9 sm:h-10 sm:w-10" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label-sm text-on-surface-variant">
              {monthLabelLong}
            </span>
            <span
              aria-hidden="true"
              className="truncate font-display text-title-md text-on-surface sm:text-headline-md"
            >
              Riwayat Transaksi
            </span>
          </div>
        </div>

        <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Riwayat Transaksi
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Telusuri seluruh catatan pemasukan, pengeluaran, dan transfer pada{' '}
            {periodContextText}.
          </p>
        </div>

        <div className="no-print flex shrink-0 items-center gap-2">
          {/* Ekspor: Ikon di Mobile, Tombol teks di Tablet & Desktop */}
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            aria-label="Ekspor rekap transaksi"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant/60 bg-surface-container-lowest text-on-surface transition-colors duration-state ease-state hover:bg-surface-container-low sm:h-auto sm:w-auto sm:min-h-[44px] sm:gap-1.5 sm:rounded-md sm:px-4 sm:py-2.5 sm:text-label-lg lg:px-6"
          >
            <Icon name="download" size={20} />
            <span className="hidden sm:inline lg:hidden">Ekspor</span>
            <span className="hidden lg:inline">Ekspor rekap</span>
          </button>

          {/* Catat transaksi: Ikon + di Mobile, Tombol penuh di Tablet & Desktop */}
          <button
            type="button"
            onClick={() => navigateTo('catat')}
            aria-label="Catat transaksi baru"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-on transition-colors duration-state ease-state hover:bg-primary-container active:scale-[0.98] sm:h-auto sm:w-auto sm:min-h-[44px] sm:gap-2 sm:rounded-md sm:px-6 sm:py-2.5 sm:text-label-lg"
          >
            <span className="inline-flex sm:hidden">
              <Icon name="add" size={20} />
            </span>
            <span className="hidden sm:inline-flex">
              <Icon name="add_circle" size={20} />
            </span>
            <span className="hidden sm:inline">Catat transaksi</span>
          </button>
        </div>
      </header>

      {/* Filter, Pencarian & Ringkasan Bulan */}
      <section
        aria-label="Filter dan Ringkasan"
        className="flex flex-col gap-3 sm:gap-4 sm:rounded-xl sm:border sm:border-outline-variant/40 sm:bg-surface-container-lowest sm:p-4 sm:shadow-ambient lg:p-6"
      >
        <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="relative flex-1 lg:max-w-md">
            <label htmlFor="tx-search-input" className="sr-only">
              Cari catatan, kategori, atau dompet
            </label>
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-on-surface-variant">
              <Icon name="search" size={20} />
            </span>
            <input
              id="tx-search-input"
              type="search"
              enterKeyHint="search"
              placeholder="Cari catatan, kategori, atau dompet..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest pl-10 pr-4 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none sm:rounded-md sm:bg-surface-container-low"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 sm:shrink-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0">
            <PeriodTriggerButton
              period={periodFilter}
              onClick={() => setPeriodModalOpen(true)}
            />

            <div
              role="group"
              aria-label="Filter jenis transaksi"
              className="flex shrink-0 items-center gap-1.5 sm:flex-wrap"
            >
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'expense', label: 'Pengeluaran' },
                  { id: 'income', label: 'Pemasukan' },
                  { id: 'transfer', label: 'Transfer' },
                ] as const
              ).map((chip) => {
                const active = typeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(chip.id)}
                    className={`min-h-[36px] shrink-0 rounded-full px-4 py-1.5 text-label-sm transition-colors duration-state ease-state ${
                      active
                        ? 'bg-primary text-primary-on'
                        : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-variant sm:bg-surface-container-low'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {walletFilter !== 'all' ? (
          <div className="flex items-center justify-between rounded-md bg-primary/10 px-3.5 py-2 text-label-sm text-primary">
            <span>
              Menampilkan mutasi dompet:{' '}
              <strong>
                {walletsMap.get(walletFilter)?.name || 'Dompet terpilih'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setWalletFilter('all')}
              className="font-semibold underline"
            >
              Tampilkan semua dompet
            </button>
          </div>
        ) : null}

        {/* Bar Ringkasan Arus Kas */}
        <div
          aria-label="Ringkasan arus kas bulan terpilih"
          className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 sm:border-t sm:border-outline-variant/30 sm:pt-3 lg:gap-6 lg:pt-4"
        >
          <div className="flex flex-col gap-1 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
            <p className="text-label-sm text-on-surface-variant">
              <span className="sm:hidden">Pemasukan</span>
              <span className="hidden sm:inline">Total Pemasukan</span>
            </p>
            <p className="font-mono text-mono-md tabular-nums text-primary lg:text-mono-lg">
              {formatSignedRupiah(monthBudget.totalIncome, 'income')}
            </p>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
            <p className="text-label-sm text-on-surface-variant">
              <span className="sm:hidden">Pengeluaran</span>
              <span className="hidden sm:inline">Total Pengeluaran</span>
            </p>
            <p className="font-mono text-mono-md tabular-nums text-error lg:text-mono-lg">
              {formatSignedRupiah(monthBudget.totalSpent, 'expense')}
            </p>
          </div>

          <div className="hidden flex-col gap-1 sm:flex">
            <p className="text-label-sm text-on-surface-variant">
              Selisih Bersih
            </p>
            <p
              className={`font-mono text-mono-md tabular-nums lg:text-mono-lg ${
                netCashflow.net < 0 ? 'text-error' : 'text-on-surface'
              }`}
            >
              {formatSignedRupiah(netCashflow.net, 'net')}
            </p>
          </div>
        </div>
      </section>

      {/* Daftar Kronologis Terkelompok per Tanggal */}
      {loadingList ? null : listError ? (
        <ErrorStateCard
          message={listError}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      ) : dateGroups.length === 0 ? (
        <EmptyStateCard
          icon="receipt_long"
          title={
            combinedTransactions.length === 0
              ? 'Belum ada transaksi pada periode ini'
              : 'Tidak ada transaksi yang cocok'
          }
          description={
            combinedTransactions.length === 0
              ? 'Catat pengeluaran atau pemasukan harian Anda agar arus kas bulan ini mulai terekam.'
              : 'Coba ubah kata kunci pencarian atau setel ulang filter jenis transaksi.'
          }
          action={
            combinedTransactions.length === 0 ? (
              <button
                type="button"
                onClick={() => navigateTo('catat')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
              >
                <Icon name="add" size={18} />
                <span>Catat transaksi</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('all');
                  setWalletFilter('all');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-outline-variant/60 px-4 py-2.5 text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                <span>Reset pencarian &amp; filter</span>
              </button>
            )
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {dateGroups.map((group) => (
            <section
              key={group.dateKey}
              className="flex flex-col gap-1 sm:gap-2 sm:rounded-xl sm:border sm:border-outline-variant/40 sm:bg-surface-container-lowest sm:p-6 sm:shadow-ambient"
            >
              <div className="px-1 sm:border-b sm:border-outline-variant/30 sm:px-0 sm:pb-2">
                <h2 className="font-display text-label-lg text-on-surface sm:text-title-md">
                  {group.label}
                </h2>
              </div>

              <div className="overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:shadow-none">
                <div className="divide-y divide-outline-variant/30">
                  {group.items.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      transaction={tx}
                      walletsMap={walletsMap}
                      variant="history"
                      onSelect={(selected) => setActiveTx(selected)}
                    />
                  ))}
                </div>
              </div>
            </section>
          ))}

          {periodFilter.kind === 'month' && !hasActiveLocalFilter && hasMore ? (
            <div className="no-print flex flex-col items-center gap-1.5 pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-outline-variant/60 bg-surface-container-lowest px-8 py-2.5 text-label-lg text-primary transition-colors duration-state ease-state hover:bg-surface-container-low disabled:opacity-60 sm:w-auto"
              >
                <Icon name="expand_more" size={18} />
                <span>
                  {loadingMore ? 'Memuat data...' : 'Muat lebih banyak'}
                </span>
              </button>
              <p className="text-center text-label-sm text-on-surface-variant">
                Menampilkan transaksi terbaru bulan ini (10 per muat)
              </p>
            </div>
          ) : null}
        </div>
      )}

      <TransactionDetailModal
        transaction={activeTx}
        onClose={() => setActiveTx(null)}
        onUpdate={handleUpdateTransaction}
        onDelete={handleDeleteTransaction}
      />

      <ExportRecapModal
        open={exportOpen}
        monthLabel={monthLabelLong}
        transactionCount={filteredTransactions.length}
        onClose={() => setExportOpen(false)}
        onConfirm={(fmt) => void handleExportConfirm(fmt)}
      />

      <PeriodPickerModal
        open={periodModalOpen}
        period={periodFilter}
        onClose={() => setPeriodModalOpen(false)}
        onApply={(next) => setPeriodFilter(next)}
      />
      </div>

      <PrintableRecapReport
        transactions={filteredTransactions}
        wallets={wallets}
        walletsMap={walletsMap}
        monthLabel={monthLabelLong}
        ownerLabel={ownerLabel}
        activeFilterLabel={activeFilterLabel}
      />
    </>
  );
}

function ExportRecapModal({
  open,
  monthLabel,
  transactionCount,
  onClose,
  onConfirm,
}: {
  open: boolean;
  monthLabel: string;
  transactionCount: number;
  onClose: () => void;
  onConfirm: (format: ExportFormat) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>('pdf');

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Ekspor Rekap Transaksi"
      subtitle={`${monthLabel} • ${transactionCount} transaksi`}
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-2">
          <span className="text-label-lg text-on-surface">
            Pilih Format File
          </span>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={format === 'pdf'}
              onClick={() => setFormat('pdf')}
              className={`flex flex-col items-start gap-1 rounded-xl border-2 p-4 text-left transition-colors duration-state ease-state ${
                format === 'pdf'
                  ? 'border-primary bg-surface-variant/60 text-primary'
                  : 'border-outline-variant/50 bg-surface-container-low text-on-surface hover:border-primary/40'
              }`}
            >
              <Icon name="picture_as_pdf" size={20} />
              <span className="text-label-lg">PDF (.pdf)</span>
              <span className="text-label-sm text-on-surface-variant">
                Laporan siap baca
              </span>
            </button>

            <button
              type="button"
              aria-pressed={format === 'xlsx'}
              onClick={() => setFormat('xlsx')}
              className={`flex flex-col items-start gap-1 rounded-xl border-2 p-4 text-left transition-colors duration-state ease-state ${
                format === 'xlsx'
                  ? 'border-primary bg-surface-variant/60 text-primary'
                  : 'border-outline-variant/50 bg-surface-container-low text-on-surface hover:border-primary/40'
              }`}
            >
              <Icon name="table_view" size={20} />
              <span className="text-label-lg">Excel (.xlsx)</span>
              <span className="text-label-sm text-on-surface-variant">
                Data siap olah
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-md bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface transition-colors duration-state ease-state hover:bg-surface-variant sm:flex-none sm:px-6"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onConfirm(format)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container sm:flex-none sm:px-6"
          >
            <Icon name="download" size={18} />
            <span>Unduh rekap</span>
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

function TransactionDetailModal({
  transaction,
  onClose,
  onUpdate,
  onDelete,
}: {
  transaction: Transaction | null;
  onClose: () => void;
  onUpdate: (
    txId: string,
    input: {
      type: 'expense' | 'income';
      amount: number;
      walletId: string;
      category: string;
      note?: string;
      occurredAt: Date;
    }
  ) => Promise<void>;
  onDelete: (txId: string) => Promise<void>;
}) {
  const { wallets } = useFinance();
  const [amount, setAmount] = useState<number>(0);
  const [walletId, setWalletId] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (transaction) {
      setAmount(transaction.amount);
      setWalletId(transaction.walletId);
      setCategory(transaction.category);
      setNote(transaction.note || '');
      setConfirmDelete(false);
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [transaction]);

  if (!transaction) return null;

  const isTransfer = transaction.type === 'transfer';
  const categories =
    transaction.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (isTransfer) return;

    const err = validatePositiveNominal(amount);
    if (err) {
      setErrorMsg(err);
      amountRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onUpdate(transaction.id, {
        type: transaction.type === 'income' ? 'income' : 'expense',
        amount,
        walletId,
        category,
        note: note.trim() || undefined,
        occurredAt: transaction.occurredAt,
      });
      onClose();
    } catch (updateErr) {
      setErrorMsg(
        updateErr instanceof Error
          ? updateErr.message
          : 'Gagal memperbarui transaksi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onDelete(transaction.id);
      onClose();
    } catch (delErr) {
      setErrorMsg(
        delErr instanceof Error
          ? delErr.message
          : 'Gagal menghapus transaksi.'
      );
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={Boolean(transaction)}
      onClose={onClose}
      title={isTransfer ? 'Detail pindah saldo' : 'Edit transaksi'}
      subtitle={
        isTransfer
          ? 'Menghapus pindah saldo akan mengembalikan saldo kedua dompet.'
          : 'Perubahan nominal atau dompet akan menyesuaikan saldo dan anggaran secara atomik.'
      }
    >
      {isTransfer ? (
        <div className="space-y-4">
          <div className="rounded-lg bg-surface-container-low p-4">
            <p className="text-label-sm text-on-surface-variant">
              Nominal pindah saldo
            </p>
            <p className="mt-1 font-mono text-headline-md tabular-nums text-on-surface">
              {formatRupiah(transaction.amount)}
            </p>
            <p className="mt-1.5 text-label-sm text-primary">
              {(wallets.find((w) => w.id === transaction.walletId)?.name ||
                'Dompet asal') +
                ' → ' +
                (wallets.find((w) => w.id === transaction.targetWalletId)
                  ?.name || 'Dompet tujuan')}
            </p>
            {transaction.note ? (
              <p className="mt-2 text-body-md text-on-surface-variant">
                {transaction.note}
              </p>
            ) : null}
          </div>

          {errorMsg ? (
            <p
              role="alert"
              className="rounded-md bg-error-container px-3.5 py-2.5 text-body-md text-error-on-container"
            >
              {errorMsg}
            </p>
          ) : null}

          <div
            className={`modal-actions-wrap border-t border-outline-variant/35 pt-4 ${
              confirmDelete ? 'modal-actions-wrap--wide' : ''
            }`.trim()}
          >
            <div className="modal-actions-bar">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="modal-actions-destructive inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-error/45 px-4 py-2 text-label-lg text-error transition-colors duration-state hover:bg-error-container/40"
                >
                  <Icon name="delete" size={18} />
                  <span>Hapus transfer</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDelete()}
                  className="modal-actions-destructive inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-error px-4 py-2 text-label-lg text-error-on"
                >
                  <span>
                    {submitting ? 'Menghapus...' : 'Ya, hapus & kembalikan saldo'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="modal-actions-destructive min-h-[44px] rounded-md border border-outline-variant/60 px-4 py-2 text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="edit-tx-amount"
              className="block text-label-lg text-on-surface"
            >
              Nominal
            </label>
            <div className="mt-1.5 flex items-center rounded-md border border-outline-variant/60 bg-surface-container-low px-3.5 focus-within:border-primary">
              <span className="font-display text-title-md text-on-surface-variant">
                Rp
              </span>
              <input
                ref={amountRef}
                id="edit-tx-amount"
                type="text"
                inputMode="numeric"
                value={formatNominalInputDisplay(amount)}
                onChange={(e) => {
                  setAmount(parseRupiahInput(e.target.value));
                  if (errorMsg) setErrorMsg(null);
                }}
                className="min-h-[46px] w-full bg-transparent px-2.5 font-display text-headline-md tabular-nums text-on-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-tx-wallet"
                className="block text-label-lg text-on-surface"
              >
                Dompet
              </label>
              <SelectInput
                id="edit-tx-wallet"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                wrapperClassName="mt-1.5"
                className="min-h-[46px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low pl-3.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatRupiah(w.balance)})
                  </option>
                ))}
              </SelectInput>
            </div>

            <div>
              <label
                htmlFor="edit-tx-category"
                className="block text-label-lg text-on-surface"
              >
                Kategori
              </label>
              <SelectInput
                id="edit-tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                wrapperClassName="mt-1.5"
                className="min-h-[46px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low pl-3.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-tx-note"
              className="block text-label-lg text-on-surface"
            >
              Catatan (opsional)
            </label>
            <input
              id="edit-tx-note"
              type="text"
              maxLength={280}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low px-3.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          {errorMsg ? (
            <p
              role="alert"
              className="rounded-md bg-error-container px-3.5 py-2.5 text-body-md text-error-on-container"
            >
              {errorMsg}
            </p>
          ) : null}

          <div
            className={`modal-actions-wrap border-t border-outline-variant/35 pt-4 ${
              confirmDelete ? 'modal-actions-wrap--wide' : ''
            }`.trim()}
          >
            <div className="modal-actions-bar">
              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                  className="modal-actions-destructive inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-error/45 px-3.5 py-2 text-label-lg text-error transition-colors duration-state hover:bg-error-container/40"
                >
                  <Icon name="delete" size={18} />
                  <span>Hapus</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDelete()}
                  className="modal-actions-destructive inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-error px-3.5 py-2 text-label-lg text-error-on"
                >
                  <span>{submitting ? 'Menghapus...' : 'Konfirmasi hapus'}</span>
                </button>
              )}

              <div className="modal-actions-primary-group">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="modal-actions-cancel min-h-[44px] rounded-md border border-outline-variant/60 px-4 py-2 text-label-lg text-on-surface transition-colors duration-state hover:bg-surface-container-low"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="modal-actions-submit min-h-[44px] rounded-md bg-primary px-5 py-2 text-label-lg text-primary-on transition-colors duration-state hover:bg-primary-container disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan perubahan'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
