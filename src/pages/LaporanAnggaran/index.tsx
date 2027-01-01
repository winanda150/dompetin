import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { DompetinLogoIcon } from '../../components/DompetinLogo';
import { ErrorStateCard } from '../../components/DataStateViews';
import { Icon } from '../../components/Icon';
import { ModalDialog } from '../../components/ModalDialog';
import {
  PeriodPickerModal,
  PeriodTriggerButton,
} from '../../components/PeriodPickerModal';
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
import { subscribeTransactionsForMonths } from '../../services/transactionService';
import {
  CATEGORY_ICONS,
  createEmptyBudget,
  type Budget,
  type ExpenseCategory,
  type Transaction,
} from '../../types/finance';
import {
  formatMonthKeyLabel,
  formatPeriodLabel,
  getMonthKeysInRange,
  getRecentMonthOptions,
  isTransactionInPeriod,
  type PeriodFilter,
} from '../../utils/dateGrouping';
import {
  calculateNetCashflow,
  formatNominalInputDisplay,
  formatRupiah,
  formatSignedRupiah,
  getBudgetStatus,
  parseRupiahInput,
} from '../../utils/formatCurrency';

const SHORT_MONTH_NAMES_ID = [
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

const BUDGET_CATEGORY_ORDER: readonly ExpenseCategory[] = [
  'Makanan',
  'Belanja',
  'Transport',
  'Minuman',
  'Tagihan',
  'Lainnya',
];

const BUDGET_CATEGORY_ICONS: Partial<Record<ExpenseCategory, string>> = {
  ...CATEGORY_ICONS,
  Lainnya: 'more_horiz',
};

function getShortMonthName(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const idx = Number.parseInt(match[2], 10) - 1;
  return SHORT_MONTH_NAMES_ID[idx] || monthKey;
}

export default function LaporanAnggaranPage() {
  const { user } = useAuth();
  const { navigateTo } = useAppNavigation();
  const { currentMonthKey, updateCategoryLimits, pendingOps, isOffline } =
    useFinance();

  const sixMonthOptions = useMemo(
    () => [...getRecentMonthOptions(new Date(), 6)].reverse(),
    []
  );

  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>({
    kind: 'month',
    monthKey: currentMonthKey,
  });
  const [periodModalOpen, setPeriodModalOpen] = useState<boolean>(false);
  const [trendRange, setTrendRange] = useState<3 | 6>(3);
  const [activeTrendMonth, setActiveTrendMonth] =
    useState<string>(currentMonthKey);

  const activeRangeMonthKeys = useMemo(() => {
    if (periodFilter.kind === 'month') {
      return [periodFilter.monthKey];
    }
    const keys = getMonthKeysInRange(
      periodFilter.startDate,
      periodFilter.endDate
    );
    return keys.length > 0 ? keys : [currentMonthKey];
  }, [periodFilter, currentMonthKey]);

  const targetBudgetMonthKey =
    periodFilter.kind === 'month'
      ? periodFilter.monthKey
      : activeRangeMonthKeys[activeRangeMonthKeys.length - 1] ||
        currentMonthKey;

  const subscribedMonthKeys = useMemo(() => {
    const merged = new Set<string>([
      ...sixMonthOptions.map((o) => o.monthKey),
      ...activeRangeMonthKeys,
    ]);
    return Array.from(merged).sort();
  }, [sixMonthOptions, activeRangeMonthKeys]);

  const [rawMonthlyBudgets, setRawMonthlyBudgets] = useState<
    Record<string, Budget>
  >({});
  const [subscribedTransactions, setSubscribedTransactions] = useState<
    Transaction[]
  >([]);
  const [transactionsLoaded, setTransactionsLoaded] = useState<boolean>(false);
  const syncedFingerprintsRef = useRef<Set<string>>(new Set());
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!user) return;
    setInitialLoading(true);
    setTransactionsLoaded(false);
    setErrorMsg(null);

    const loadedSet = new Set<string>();
    let txReady = false;

    const maybeFinishLoading = () => {
      if (loadedSet.size >= 1 && txReady) {
        setInitialLoading(false);
      }
    };

    const unsubTransactions = subscribeTransactionsForMonths(
      user.uid,
      subscribedMonthKeys,
      (items) => {
        setSubscribedTransactions(items);
        setTransactionsLoaded(true);
        txReady = true;
        maybeFinishLoading();
      },
      (err) => {
        if (loadedSet.size === 0) {
          setErrorMsg(err.message);
          setInitialLoading(false);
        }
      }
    );

    const unsubs = subscribedMonthKeys.map((mKey) =>
      subscribeMonthlyBudget(
        user.uid,
        mKey,
        (nextBudget) => {
          setRawMonthlyBudgets((prev) => ({ ...prev, [mKey]: nextBudget }));
          loadedSet.add(mKey);
          maybeFinishLoading();
        },
        (err) => {
          if (loadedSet.size === 0 && !txReady) {
            setErrorMsg(err.message);
            setInitialLoading(false);
          }
        }
      )
    );

    return () => {
      unsubTransactions();
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [user, subscribedMonthKeys, reloadTick]);

  const effectiveSubscribedTransactions = useMemo(
    () =>
      mergeTransactionsWithPending(
        subscribedTransactions,
        pendingOps,
        subscribedMonthKeys
      ),
    [subscribedTransactions, pendingOps, subscribedMonthKeys]
  );

  const monthlyBudgets = useMemo(() => {
    const { budgetLimitOverrides } = applyPendingOpsOverlay(
      [],
      [],
      [],
      pendingOps
    );
    const reconciled: Record<string, Budget> = {};
    for (const mKey of subscribedMonthKeys) {
      const rawBase = rawMonthlyBudgets[mKey] || createEmptyBudget(mKey);
      const baseWithLimits = applyBudgetLimitOverride(
        rawBase,
        budgetLimitOverrides[mKey]
      );
      reconciled[mKey] = reconcileBudgetWithTransactions(
        baseWithLimits,
        effectiveSubscribedTransactions
      );
    }
    return reconciled;
  }, [
    subscribedMonthKeys,
    rawMonthlyBudgets,
    effectiveSubscribedTransactions,
    pendingOps,
  ]);

  useEffect(() => {
    if (!user || !transactionsLoaded) return;
    if (isOffline || pendingOps.length > 0) return;
    for (const opt of sixMonthOptions) {
      const stored = rawMonthlyBudgets[opt.monthKey];
      const reconciled = monthlyBudgets[opt.monthKey];
      if (!stored || !reconciled) continue;
      void syncDriftedMonthlyBudgetIfNeeded(
        user.uid,
        stored,
        reconciled,
        syncedFingerprintsRef.current
      );
    }
  }, [
    user,
    isOffline,
    pendingOps.length,
    transactionsLoaded,
    sixMonthOptions,
    rawMonthlyBudgets,
    monthlyBudgets,
  ]);

  const isWaitingSelectedMonth =
    initialLoading &&
    (!rawMonthlyBudgets[targetBudgetMonthKey] || !transactionsLoaded);

  const budget = useMemo(() => {
    if (periodFilter.kind === 'month') {
      return (
        monthlyBudgets[periodFilter.monthKey] ||
        createEmptyBudget(periodFilter.monthKey)
      );
    }
    const baseLimitsBudget =
      monthlyBudgets[targetBudgetMonthKey] ||
      createEmptyBudget(targetBudgetMonthKey);
    const rangeTransactions = effectiveSubscribedTransactions.filter((tx) =>
      isTransactionInPeriod(tx, periodFilter)
    );
    return reconcileBudgetWithTransactions(baseLimitsBudget, rangeTransactions);
  }, [
    periodFilter,
    monthlyBudgets,
    targetBudgetMonthKey,
    effectiveSubscribedTransactions,
  ]);

  const cashflow = useMemo(
    () => calculateNetCashflow(budget.totalIncome, budget.totalSpent),
    [budget.totalIncome, budget.totalSpent]
  );

  const totalBudgetStatus = useMemo(
    () => getBudgetStatus(budget.totalSpent, budget.totalLimit),
    [budget.totalSpent, budget.totalLimit]
  );

  const selectedPeriodLong = useMemo(
    () => formatPeriodLabel(periodFilter, { includeSameYear: true }),
    [periodFilter]
  );

  const trendOptions = useMemo(
    () => (trendRange === 3 ? sixMonthOptions.slice(-3) : sixMonthOptions),
    [sixMonthOptions, trendRange]
  );

  useEffect(() => {
    if (!trendOptions.some((o) => o.monthKey === activeTrendMonth)) {
      const latest = trendOptions[trendOptions.length - 1];
      if (latest) setActiveTrendMonth(latest.monthKey);
    }
  }, [trendOptions, activeTrendMonth]);

  const { trendMaxAmount, hasTrendActivity } = useMemo(() => {
    let maxVal = 1;
    let hasActivity = false;
    for (const opt of trendOptions) {
      const b = monthlyBudgets[opt.monthKey];
      if (b && (b.totalIncome > 0 || b.totalSpent > 0)) {
        hasActivity = true;
        maxVal = Math.max(maxVal, b.totalIncome, b.totalSpent);
      }
    }
    return { trendMaxAmount: maxVal, hasTrendActivity: hasActivity };
  }, [trendOptions, monthlyBudgets]);

  const activeTrendBudget = useMemo(
    () =>
      monthlyBudgets[activeTrendMonth] || createEmptyBudget(activeTrendMonth),
    [monthlyBudgets, activeTrendMonth]
  );

  const activeTrendCashflow = useMemo(
    () =>
      calculateNetCashflow(
        activeTrendBudget.totalIncome,
        activeTrendBudget.totalSpent
      ),
    [activeTrendBudget.totalIncome, activeTrendBudget.totalSpent]
  );

  const cashflowMax = Math.max(1, budget.totalIncome, budget.totalSpent);
  const incomeBarWidth =
    budget.totalIncome > 0
      ? Math.max(6, Math.round((budget.totalIncome / cashflowMax) * 100))
      : 0;
  const expenseBarWidth =
    budget.totalSpent > 0
      ? Math.max(6, Math.round((budget.totalSpent / cashflowMax) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Header Kontekstual */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 lg:hidden">
          <DompetinLogoIcon size={40} className="h-9 w-9 sm:h-10 sm:w-10" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label-sm text-on-surface-variant">
              {selectedPeriodLong}
            </span>
            <span
              aria-hidden="true"
              className="truncate font-display text-title-md text-on-surface sm:text-headline-md"
            >
              Laporan &amp; Anggaran
            </span>
          </div>
        </div>

        <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Laporan &amp; Anggaran
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Evaluasi arus kas periode {selectedPeriodLong} dan kendalikan batas
            belanja tiap kategori.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {/* Desktop Period Trigger */}
          <div className="hidden lg:flex">
            <PeriodTriggerButton
              period={periodFilter}
              size="md"
              onClick={() => setPeriodModalOpen(true)}
            />
          </div>

          <button
            type="button"
            onClick={() => setEditModalOpen(true)}
            aria-label="Atur anggaran"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant sm:h-auto sm:w-auto sm:min-h-[44px] sm:gap-2 sm:rounded-md sm:bg-primary sm:px-4 sm:py-2.5 sm:text-label-lg sm:text-primary-on sm:hover:bg-primary-container lg:px-6"
          >
            <Icon name="tune" size={20} />
            <span className="hidden sm:inline">Atur anggaran</span>
          </button>
        </div>
      </header>

      {/* Pemilih Periode untuk Mobile & Tablet */}
      <div className="flex items-center justify-between gap-4 lg:hidden">
        <PeriodTriggerButton
          period={periodFilter}
          onClick={() => setPeriodModalOpen(true)}
        />
        <span className="text-label-sm text-on-surface-variant sm:hidden">
          {BUDGET_CATEGORY_ORDER.length} Kategori
        </span>
        <span className="hidden text-label-sm text-on-surface-variant sm:inline">
          {BUDGET_CATEGORY_ORDER.length} Kategori Pengeluaran
        </span>
      </div>

      {isWaitingSelectedMonth ? null : errorMsg && !monthlyBudgets[targetBudgetMonthKey] ? (
        <ErrorStateCard
          message={errorMsg}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      ) : (
        <>
          {/* Ringkasan Arus Kas & Total Anggaran */}
          <section
            aria-label="Ringkasan Laporan dan Anggaran"
            className="grid grid-cols-1 items-stretch gap-6 sm:grid-cols-12 sm:gap-4 lg:gap-6"
          >
            {/* Kartu Selisih Arus Kas */}
            <div className="flex h-full flex-col justify-between gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient sm:col-span-7">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-label-sm text-on-surface-variant">
                    <span className="sm:hidden">Selisih Bersih</span>
                    <span className="hidden sm:inline">Selisih Arus Kas</span>
                  </span>
                  <p
                    className={`hidden font-display text-display-lg tabular-nums lg:block ${
                      cashflow.status === 'defisit'
                        ? 'text-error'
                        : 'text-primary'
                    }`}
                  >
                    {formatSignedRupiah(cashflow.net, 'net')}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full px-3 py-0.5 text-label-sm font-semibold lg:py-1 ${
                    cashflow.status === 'surplus'
                      ? 'bg-surface-variant text-primary'
                      : cashflow.status === 'defisit'
                        ? 'bg-error-container text-error-on-container'
                        : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {cashflow.status === 'surplus'
                    ? 'Surplus'
                    : cashflow.status === 'defisit'
                      ? 'Defisit'
                      : 'Seimbang'}
                </span>
              </div>

              <p
                className={`font-display text-display-lg-mobile tabular-nums sm:text-display-lg lg:hidden ${
                  cashflow.status === 'defisit' ? 'text-error' : 'text-primary'
                }`}
              >
                {formatSignedRupiah(cashflow.net, 'net')}
              </p>

              <div className="grid grid-cols-1 gap-2 border-t border-outline-variant/30 pt-2 sm:grid-cols-2 sm:gap-4 sm:pt-3 lg:gap-6 lg:pt-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start lg:flex-row lg:items-center">
                    <span className="text-label-sm text-on-surface-variant">
                      Pemasukan
                    </span>
                    <span className="font-mono text-mono-md tabular-nums text-primary">
                      {formatSignedRupiah(budget.totalIncome, 'income')}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container sm:hidden lg:block lg:h-2.5">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-surface-enter"
                      style={{ width: `${incomeBarWidth}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start lg:flex-row lg:items-center">
                    <span className="text-label-sm text-on-surface-variant">
                      Pengeluaran
                    </span>
                    <span className="font-mono text-mono-md tabular-nums text-error">
                      {formatSignedRupiah(budget.totalSpent, 'expense')}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container sm:hidden lg:block lg:h-2.5">
                    <div
                      className="h-full rounded-full bg-error transition-all duration-surface-enter"
                      style={{ width: `${expenseBarWidth}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Kartu Total Anggaran */}
            <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient sm:col-span-5 lg:gap-4">
              <div className="order-1 flex items-center justify-between gap-2">
                <h2 className="font-display text-title-md text-on-surface lg:text-headline-md">
                  Total Anggaran
                </h2>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-label-sm font-semibold ${
                    totalBudgetStatus.state === 'exceeded'
                      ? 'bg-error-container text-error-on-container'
                      : totalBudgetStatus.state === 'warning'
                        ? 'bg-secondary-container/25 text-secondary'
                        : 'bg-surface-container-low text-primary'
                  }`}
                >
                  <span className="lg:hidden">
                    {totalBudgetStatus.percentage}%
                  </span>
                  <span className="hidden lg:inline">
                    {totalBudgetStatus.percentage}% terpakai
                  </span>
                </span>
              </div>

              {/* Mobile: bar dulu, lalu nominal; Tablet: nominal + sisa, lalu bar; Desktop: nominal | batas + bar + keterangan */}
              <div className="order-3 flex flex-col gap-1 sm:order-2 lg:gap-2">
                <div className="flex items-baseline justify-between gap-2 sm:flex-col lg:flex-row">
                  <span className="font-mono text-mono-md tabular-nums text-on-surface sm:font-display sm:text-headline-md lg:text-headline-lg">
                    {formatRupiah(budget.totalSpent)}
                  </span>
                  <span className="text-body-md tabular-nums text-on-surface-variant">
                    dari {formatRupiah(budget.totalLimit)}
                    <span className="hidden sm:inline lg:hidden">
                      {totalBudgetStatus.remaining !== null &&
                      totalBudgetStatus.remaining >= 0
                        ? ` • Tersisa ${formatRupiah(totalBudgetStatus.remaining)}`
                        : totalBudgetStatus.remaining !== null
                          ? ` • Melebihi ${formatRupiah(Math.abs(totalBudgetStatus.remaining))}`
                          : ''}
                    </span>
                  </span>
                </div>
              </div>

              <div
                role="progressbar"
                aria-label="Total pemakaian anggaran bulanan"
                aria-valuenow={totalBudgetStatus.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="order-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-container sm:order-3 lg:h-3"
              >
                <div
                  className={`h-full rounded-full transition-all duration-surface-enter ${
                    totalBudgetStatus.state === 'exceeded'
                      ? 'bg-error'
                      : totalBudgetStatus.state === 'warning'
                        ? 'bg-secondary-container'
                        : 'bg-primary'
                  }`}
                  style={{ width: `${totalBudgetStatus.progressWidth}%` }}
                />
              </div>

              <p className="order-4 hidden text-body-md text-on-surface-variant lg:block">
                {totalBudgetStatus.remaining !== null &&
                totalBudgetStatus.remaining >= 0
                  ? `Tersisa ${formatRupiah(totalBudgetStatus.remaining)}. Pengeluaran masih terkendali untuk sisa bulan ini.`
                  : totalBudgetStatus.remaining !== null
                    ? `Melebihi total anggaran ${formatRupiah(Math.abs(totalBudgetStatus.remaining))}.`
                    : 'Batas anggaran bulanan belum diatur.'}
              </p>
            </div>
          </section>

          {/* Grafik Tren Arus Kas (3-6 Bulan) */}
          <section
            aria-label="Grafik Tren Arus Kas"
            className="flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient"
          >
            <div className="flex items-start justify-between gap-2 sm:items-center sm:gap-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-title-md text-on-surface lg:text-headline-md">
                  Tren Arus Kas
                </h2>
                <span className="text-label-sm text-on-surface-variant lg:text-body-md">
                  <span className="sm:hidden">Pemasukan vs. Pengeluaran</span>
                  <span className="hidden sm:inline lg:hidden">
                    Perbandingan pemasukan dan pengeluaran antarbulan
                  </span>
                  <span className="hidden lg:inline">
                    Bandingkan pemasukan dan pengeluaran antarbulan dalam sekali
                    lirik.
                  </span>
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-4 lg:gap-6">
                <div className="hidden items-center gap-4 sm:flex">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" />
                    <span className="text-label-sm text-on-surface-variant">
                      Pemasukan
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-error" />
                    <span className="text-label-sm text-on-surface-variant">
                      Pengeluaran
                    </span>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Rentang bulan grafik"
                  className="flex shrink-0 items-center gap-1 rounded-full border border-outline-variant/40 bg-surface-container-low p-1"
                >
                  {([3, 6] as const).map((r) => {
                    const active = trendRange === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTrendRange(r)}
                        className={`min-h-[30px] rounded-full px-2.5 py-1 text-label-sm transition-colors duration-state ease-state sm:px-3 ${
                          active
                            ? 'bg-primary text-primary-on'
                            : 'text-on-surface-variant hover:bg-surface-variant'
                        }`}
                      >
                        <span className="sm:hidden">{r} Bln</span>
                        <span className="hidden sm:inline">{r} Bulan</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {!hasTrendActivity ? (
              /* Kondisi Kosong Grafik Tren Arus Kas untuk Pengguna Baru */
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-outline-variant/80 bg-surface-container-low/40 px-6 py-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-variant text-primary">
                  <Icon name="bar_chart" size={26} />
                </span>
                <div className="flex max-w-md flex-col gap-1">
                  <h3 className="font-display text-title-md text-on-surface">
                    Belum ada data tren arus kas
                  </h3>
                  <p className="text-body-md text-on-surface-variant">
                    Catat pemasukan atau pengeluaran pertama Anda dalam{' '}
                    {trendRange} bulan terakhir agar grafik perbandingan
                    antarbulan muncul otomatis di sini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('catat')}
                  className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
                >
                  <Icon name="add_circle" size={18} />
                  <span>Catat transaksi pertama</span>
                </button>
              </div>
            ) : (
              <>
                {/* Info Detail Bulan Terpilih pada Grafik */}
                <div className="flex flex-col gap-1 rounded-lg border border-outline-variant/30 bg-surface-container-low px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between lg:px-6 lg:py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-label-lg text-on-surface lg:font-display lg:text-title-md">
                      <span className="lg:hidden">
                        {formatMonthKeyLabel(activeTrendMonth, 'short')}
                      </span>
                      <span className="hidden lg:inline">
                        {formatMonthKeyLabel(activeTrendMonth, 'long')}
                      </span>
                    </span>
                    <span className="font-mono text-mono-md tabular-nums text-primary sm:hidden">
                      {formatSignedRupiah(activeTrendCashflow.net, 'net')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end sm:gap-6 lg:gap-8">
                    <span className="font-mono text-label-sm tabular-nums text-primary sm:text-mono-md">
                      <span className="lg:hidden">Masuk </span>
                      <span className="hidden lg:inline">Pemasukan </span>
                      {formatSignedRupiah(
                        activeTrendBudget.totalIncome,
                        'income'
                      )}
                    </span>
                    <span className="font-mono text-label-sm tabular-nums text-error sm:text-mono-md">
                      <span className="lg:hidden">Keluar </span>
                      <span className="hidden lg:inline">Pengeluaran </span>
                      {formatSignedRupiah(
                        activeTrendBudget.totalSpent,
                        'expense'
                      )}
                    </span>
                    <span className="hidden font-mono text-mono-md tabular-nums text-on-surface sm:inline">
                      Selisih{' '}
                      {formatSignedRupiah(activeTrendCashflow.net, 'net')}
                    </span>
                  </div>
                </div>

                {/* Grouped Bar Chart */}
                <div
                  className={`grid h-32 items-end border-b border-outline-variant/40 pb-2 pt-2 sm:h-36 lg:h-40 ${
                    trendRange === 6
                      ? 'grid-cols-6 gap-1 sm:gap-2 lg:gap-4'
                      : 'grid-cols-3 gap-2 sm:gap-4 lg:gap-6'
                  }`}
                >
                  {trendOptions.map((opt) => {
                    const b = monthlyBudgets[opt.monthKey];
                    const inc = b?.totalIncome ?? 0;
                    const spent = b?.totalSpent ?? 0;
                    const inPct =
                      inc > 0
                        ? Math.max(6, Math.round((inc / trendMaxAmount) * 100))
                        : 0;
                    const outPct =
                      spent > 0
                        ? Math.max(
                            6,
                            Math.round((spent / trendMaxAmount) * 100)
                          )
                        : 0;
                    const isSelected = opt.monthKey === activeTrendMonth;
                    const barWidthClass =
                      trendRange === 6
                        ? 'w-2 sm:w-3 lg:w-4'
                        : 'w-3 sm:w-4 lg:w-5';

                    return (
                      <button
                        key={opt.monthKey}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setActiveTrendMonth(opt.monthKey)}
                        className={`flex flex-col items-center gap-1.5 rounded-lg px-1 py-1 transition-colors duration-state ease-state sm:px-2 sm:py-1.5 lg:px-3 lg:py-2 ${
                          isSelected
                            ? 'bg-surface-container-low'
                            : 'hover:bg-surface-container-low'
                        }`}
                      >
                        <div className="flex h-20 w-full items-end justify-center gap-1 sm:h-24 sm:gap-1.5 lg:h-28 lg:gap-2">
                          <div
                            className={`${barWidthClass} rounded-t-sm transition-all duration-surface-enter ${
                              inc > 0 ? 'bg-primary' : 'h-1 bg-surface-container'
                            }`}
                            style={inc > 0 ? { height: `${inPct}%` } : undefined}
                          />
                          <div
                            className={`${barWidthClass} rounded-t-sm transition-all duration-surface-enter ${
                              spent > 0 ? 'bg-error' : 'h-1 bg-surface-container'
                            }`}
                            style={
                              spent > 0 ? { height: `${outPct}%` } : undefined
                            }
                          />
                        </div>
                        <span
                          className={`text-label-sm ${
                            isSelected
                              ? 'font-semibold text-primary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          <span className="sm:hidden">
                            {getShortMonthName(opt.monthKey)}
                          </span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Mobile Legend */}
                <div className="flex items-center justify-center gap-6 sm:hidden">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" />
                    <span className="text-label-sm text-on-surface-variant">
                      Pemasukan
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-error" />
                    <span className="text-label-sm text-on-surface-variant">
                      Pengeluaran
                    </span>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Anggaran Per Kategori */}
          <section
            aria-label="Anggaran Per Kategori"
            className="flex flex-col gap-2.5 sm:gap-3 lg:gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-md text-on-surface lg:text-headline-md">
                <span className="sm:hidden">Per Kategori</span>
                <span className="hidden sm:inline">Anggaran Per Kategori</span>
              </h2>

              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="text-label-sm text-primary hover:underline sm:hidden"
              >
                Ubah batas
              </button>

              <span className="hidden text-label-sm text-on-surface-variant lg:inline">
                {BUDGET_CATEGORY_ORDER.length} Kategori Pengeluaran
              </span>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-2.5 sm:grid-cols-2 sm:gap-4 lg:gap-6">
              {BUDGET_CATEGORY_ORDER.map((cat) => {
                const entry = budget.categories[cat] || {
                  limit: null,
                  spent: 0,
                };
                const status = getBudgetStatus(entry.spent, entry.limit);

                const statusToneText =
                  status.state === 'exceeded'
                    ? 'text-error'
                    : status.state === 'warning'
                      ? 'text-secondary'
                      : 'text-on-surface-variant';

                const badgeToneClass =
                  status.state === 'exceeded'
                    ? 'bg-error-container text-error-on-container'
                    : status.state === 'warning'
                      ? 'bg-surface-container-low text-secondary'
                      : status.state === 'unbounded'
                        ? 'bg-surface-container-low text-on-surface-variant'
                        : 'bg-surface-container-low text-primary';

                const iconToneClass =
                  status.state === 'exceeded'
                    ? 'text-error'
                    : status.state === 'warning'
                      ? 'text-secondary'
                      : status.state === 'unbounded'
                        ? 'text-on-surface-variant'
                        : 'text-primary';

                const subtitleMobile =
                  status.remaining === null
                    ? 'Belum diberi batas'
                    : status.remaining >= 0
                      ? `Sisa ${formatRupiah(status.remaining)}`
                      : `Melebihi ${formatRupiah(Math.abs(status.remaining))}`;

                const subtitleWide =
                  status.remaining === null
                    ? 'Belum diberi batas'
                    : status.state === 'warning'
                      ? `Mendekati batas • Sisa ${formatRupiah(status.remaining)}`
                      : status.state === 'exceeded'
                        ? `Melebihi batas • ${formatRupiah(Math.abs(status.remaining))}`
                        : `Sisa ${formatRupiah(status.remaining)}`;

                return (
                  <article
                    key={cat}
                    className="flex h-full flex-col justify-between gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-ambient sm:p-6 lg:gap-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5 lg:gap-4">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-low sm:hidden lg:flex lg:h-10 lg:w-10 ${iconToneClass}`}
                        >
                          <Icon
                            name={
                              BUDGET_CATEGORY_ICONS[cat] ||
                              CATEGORY_ICONS[cat] ||
                              'category'
                            }
                            size={19}
                          />
                        </span>
                        <div className="flex min-w-0 flex-col">
                          <h3 className="truncate text-label-lg text-on-surface sm:font-display sm:text-title-md">
                            {cat}
                          </h3>
                          <span
                            className={`truncate text-label-sm tabular-nums ${statusToneText}`}
                          >
                            <span className="sm:hidden">{subtitleMobile}</span>
                            <span className="hidden sm:inline">
                              {subtitleWide}
                            </span>
                          </span>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-label-sm font-semibold lg:px-3 ${badgeToneClass}`}
                      >
                        {status.state === 'unbounded'
                          ? 'Opsional'
                          : `${status.percentage}%`}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`Pemakaian kategori ${cat}`}
                      aria-valuenow={
                        status.state === 'unbounded' ? 0 : status.percentage
                      }
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2 w-full overflow-hidden rounded-full bg-surface-container lg:h-2.5"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-surface-enter ${
                          status.state === 'exceeded'
                            ? 'bg-error'
                            : status.state === 'warning'
                              ? 'bg-secondary-container'
                              : 'bg-primary'
                        }`}
                        style={{
                          width:
                            status.state === 'unbounded'
                              ? '0%'
                              : `${status.progressWidth}%`,
                        }}
                      />
                    </div>

                    {/* Mobile & Desktop: nominal kiri, batas kanan; Tablet: gabungan inline */}
                    <div className="flex items-center justify-between gap-2 sm:hidden lg:flex">
                      <span className="font-mono text-mono-md tabular-nums text-on-surface lg:text-mono-lg">
                        {formatRupiah(entry.spent)}
                      </span>
                      <span className="text-label-sm tabular-nums text-on-surface-variant lg:text-body-md">
                        {entry.limit !== null
                          ? `Batas ${formatRupiah(entry.limit)}`
                          : 'Tanpa batas'}
                      </span>
                    </div>

                    <span className="hidden font-mono text-mono-md tabular-nums text-on-surface-variant sm:block lg:hidden">
                      {entry.limit !== null
                        ? `${formatRupiah(entry.spent)} / ${formatRupiah(entry.limit)}`
                        : `${formatRupiah(entry.spent)} • Tanpa batas`}
                    </span>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      <BudgetLimitsModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        budget={budget}
        onSave={(limits) => updateCategoryLimits(targetBudgetMonthKey, limits)}
      />

      <PeriodPickerModal
        open={periodModalOpen}
        period={periodFilter}
        onClose={() => setPeriodModalOpen(false)}
        onApply={(next) => {
          setPeriodFilter(next);
          if (next.kind === 'month') {
            setActiveTrendMonth(next.monthKey);
          } else {
            setActiveTrendMonth(next.endDate.slice(0, 7));
          }
        }}
      />
    </div>
  );
}

function BudgetLimitsModal({
  open,
  onClose,
  budget,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  budget: Budget;
  onSave: (
    limits: Partial<Record<ExpenseCategory, number | null>>
  ) => Promise<void>;
}) {
  const [draftLimits, setDraftLimits] = useState<
    Record<ExpenseCategory, number | null>
  >({
    Makanan: 2000000,
    Belanja: 1000000,
    Transport: 800000,
    Minuman: 300000,
    Tagihan: 900000,
    Lainnya: null,
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraftLimits({
        Makanan: budget.categories.Makanan?.limit ?? 2000000,
        Belanja: budget.categories.Belanja?.limit ?? 1000000,
        Transport: budget.categories.Transport?.limit ?? 800000,
        Minuman: budget.categories.Minuman?.limit ?? 300000,
        Tagihan: budget.categories.Tagihan?.limit ?? 900000,
        Lainnya: budget.categories.Lainnya?.limit ?? null,
      });
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [open, budget]);

  const previewTotal = BUDGET_CATEGORY_ORDER.reduce(
    (sum, cat) => sum + (draftLimits[cat] || 0),
    0
  );
  const previewPct =
    previewTotal > 0 ? Math.round((budget.totalSpent / previewTotal) * 100) : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSave({
        Makanan: draftLimits.Makanan ?? 0,
        Belanja: draftLimits.Belanja ?? 0,
        Transport: draftLimits.Transport ?? 0,
        Minuman: draftLimits.Minuman ?? 0,
        Tagihan: draftLimits.Tagihan ?? 0,
        Lainnya:
          draftLimits.Lainnya && draftLimits.Lainnya > 0
            ? draftLimits.Lainnya
            : null,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan batas anggaran.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Atur Batas Anggaran"
      subtitle={`${formatMonthKeyLabel(budget.monthKey, 'long')} • ${BUDGET_CATEGORY_ORDER.length} Kategori Pengeluaran`}
    >
      <div className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-outline-variant/30 bg-surface-container-low p-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-label-sm text-on-surface-variant">
            Total Batas Bulanan
          </span>
          <span className="font-display text-headline-md tabular-nums text-primary">
            {formatRupiah(previewTotal)}
          </span>
          <span className="text-label-sm tabular-nums text-on-surface-variant">
            Terpakai {formatRupiah(budget.totalSpent)}
          </span>
        </div>
        <span className="shrink-0 rounded-full border border-outline-variant/40 bg-surface-container-lowest px-3 py-1 text-label-sm tabular-nums text-primary">
          {previewPct}%
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        {BUDGET_CATEGORY_ORDER.map((cat) => {
          const spent = budget.categories[cat]?.spent || 0;
          const limitVal = draftLimits[cat];
          const isWarn =
            typeof limitVal === 'number' &&
            limitVal > 0 &&
            spent / limitVal >= 0.85;

          return (
            <div key={cat} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`budget-limit-${cat}`}
                  className="text-label-lg text-on-surface"
                >
                  {cat}
                </label>
                <span
                  className={`text-label-sm tabular-nums ${
                    isWarn ? 'text-secondary' : 'text-on-surface-variant'
                  }`}
                >
                  Terpakai {formatRupiah(spent)}
                </span>
              </div>
              <div
                className={`relative flex items-center rounded-md border bg-surface-container-low transition-colors focus-within:border-primary ${
                  isWarn ? 'border-secondary/50' : 'border-outline-variant/60'
                }`}
              >
                <span className="pl-3 font-mono text-mono-md text-on-surface-variant">
                  Rp
                </span>
                <input
                  id={`budget-limit-${cat}`}
                  type="text"
                  inputMode="numeric"
                  placeholder={cat === 'Lainnya' ? 'Tanpa batas' : '0'}
                  value={
                    limitVal && limitVal > 0
                      ? formatNominalInputDisplay(limitVal)
                      : ''
                  }
                  onChange={(e) => {
                    const parsed = parseRupiahInput(e.target.value);
                    setDraftLimits((prev) => ({
                      ...prev,
                      [cat]:
                        cat === 'Lainnya' && parsed === 0 ? null : parsed,
                    }));
                  }}
                  className="min-h-[42px] w-full bg-transparent px-2.5 font-mono text-mono-md tabular-nums text-on-surface focus:outline-none"
                />
              </div>
            </div>
          );
        })}

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-1.5 rounded-md bg-error-container px-4 py-2.5 text-body-md text-error-on-container"
          >
            <Icon name="error" size={18} className="mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 border-t border-outline-variant/30 pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] rounded-md bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-6 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container disabled:opacity-60"
          >
            <Icon name="check" size={18} />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Batas'}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
