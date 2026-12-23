import { useMemo, useState } from 'react';
import savingGoalIllustration from '../../assets/ilustrasi-dompetin.webp';
import { DompetinLogoIcon } from '../../components/DompetinLogo';
import { ErrorStateCard } from '../../components/DataStateViews';
import { GoalDepositModal } from '../../components/GoalDepositModal';
import { Icon } from '../../components/Icon';
import { TransactionRow } from '../../components/TransactionRow';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import {
  WALLET_TYPE_ICONS,
  type SavingGoal,
  type WalletType,
} from '../../types/finance';
import {
  formatMonthKeyLabel,
  getRemainingDaysInMonth,
} from '../../utils/dateGrouping';
import {
  formatRupiah,
  formatSignedRupiah,
  getBudgetStatus,
} from '../../utils/formatCurrency';

type RecentTxFilter = 'all' | 'expense' | 'income';

const SHORT_WALLET_TYPE_LABELS: Record<WalletType, string> = {
  bank: 'Rekening',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
};

const HIDE_BALANCES_STORAGE_KEY = 'dompetin_hide_balances';

function readHideBalancesPreference(): boolean {
  try {
    return window.localStorage.getItem(HIDE_BALANCES_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function maskCurrencyText(formatted: string, hide: boolean): string {
  if (!hide) return formatted;
  if (formatted.startsWith('+')) return '+Rp ••••••';
  if (formatted.startsWith('-')) return '-Rp ••••••';
  return 'Rp ••••••';
}

function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function getGreetingName(displayName?: string, email?: string): string {
  const cleanName = (displayName || '').trim();
  if (cleanName) {
    return cleanName;
  }
  const emailName = (email || '').split('@')[0]?.trim();
  return emailName || 'Pengguna';
}

export default function BerandaPage() {
  const { user, signOutUser } = useAuth();
  const { navigateTo } = useAppNavigation();
  const {
    wallets,
    recentTransactions,
    currentBudget,
    previousBudget,
    savingGoals,
    currentMonthKey,
    loadingData,
    dataError,
    retryListeners,
  } = useFinance();

  const [selectedGoalForDeposit, setSelectedGoalForDeposit] =
    useState<SavingGoal | null>(null);
  const [hideBalances, setHideBalances] = useState<boolean>(
    readHideBalancesPreference
  );
  const [txFilter, setTxFilter] = useState<RecentTxFilter>('all');

  const toggleHideBalances = () => {
    setHideBalances((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          HIDE_BALANCES_STORAGE_KEY,
          next ? '1' : '0'
        );
      } catch {
        // Abaikan jika penyimpanan lokal tidak tersedia
      }
      return next;
    });
  };

  const totalNetBalance = useMemo(
    () => wallets.reduce((acc, item) => acc + item.balance, 0),
    [wallets]
  );

  const walletsMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const budgetStatus = useMemo(
    () => getBudgetStatus(currentBudget.totalSpent, currentBudget.totalLimit),
    [currentBudget.totalSpent, currentBudget.totalLimit]
  );

  const priorityGoal = useMemo(() => {
    if (savingGoals.length === 0) return null;
    return (
      savingGoals.find((g) => g.title.toLowerCase().includes('dana darurat')) ||
      savingGoals[0]
    );
  }, [savingGoals]);

  const filteredRecentTransactions = useMemo(() => {
    const base =
      txFilter === 'all'
        ? recentTransactions
        : recentTransactions.filter((tx) => tx.type === txFilter);
    return base.slice(0, 4);
  }, [recentTransactions, txFilter]);

  const remainingDays = useMemo(() => getRemainingDaysInMonth(), []);
  const monthLabel = useMemo(
    () => formatMonthKeyLabel(currentMonthKey, 'long'),
    [currentMonthKey]
  );
  const greetingText = useMemo(
    () =>
      `${getTimeGreeting()}, ${getGreetingName(user?.displayName, user?.email)}`,
    [user?.displayName, user?.email]
  );

  const heroInsightText = useMemo(() => {
    if (previousBudget.totalSpent > 0) {
      const diff = previousBudget.totalSpent - currentBudget.totalSpent;
      const pct = Math.round(
        (Math.abs(diff) / previousBudget.totalSpent) * 100
      );
      if (diff > 0 && pct > 0) {
        return `Pengeluaran bulan ini ${pct}% lebih hemat dari bulan lalu.`;
      }
      if (diff < 0 && pct > 0) {
        return `Pengeluaran bulan ini ${pct}% lebih tinggi dari bulan lalu.`;
      }
      return 'Pengeluaran bulan ini setara dengan bulan lalu.';
    }

    if (currentBudget.totalSpent > 0) {
      return `Total pengeluaran bulan ini ${maskCurrencyText(
        formatRupiah(currentBudget.totalSpent),
        hideBalances
      )}.`;
    }

    if (wallets.length > 0) {
      return 'Pantau seluruh saldo dompet dan catat transaksi harian Anda.';
    }

    return 'Tambahkan dompet pertama untuk mulai memantau arus kas Anda.';
  }, [
    previousBudget.totalSpent,
    currentBudget.totalSpent,
    wallets.length,
    hideBalances,
  ]);

  if (loadingData) {
    return null;
  }

  if (dataError) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-headline-lg text-on-surface">
          Ringkasan Saldo
        </h1>
        <ErrorStateCard message={dataError} onRetry={retryListeners} />
      </div>
    );
  }

  const goalProgressPercent = priorityGoal
    ? Math.min(
        100,
        Math.round(
          (priorityGoal.currentAmount / Math.max(1, priorityGoal.targetAmount)) *
            100
        )
      )
    : 0;

  const goalRemainingAmount = priorityGoal
    ? Math.max(0, priorityGoal.targetAmount - priorityGoal.currentAmount)
    : 0;

  const budgetBadgeClass =
    budgetStatus.state === 'exceeded'
      ? 'bg-error-container text-error-on-container'
      : budgetStatus.state === 'warning'
        ? 'bg-secondary-container/25 text-secondary'
        : 'bg-surface-container-low text-primary';

  return (
    <div className="flex flex-col gap-6">
      {/* Header Beranda: Mobile (Greeting + Dompetin + Eye), Tablet (+ Catat), Desktop (Ringkasan Saldo + Subtitle + Actions) */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 lg:hidden">
          <DompetinLogoIcon size={40} className="h-9 w-9 sm:h-10 sm:w-10" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label-sm text-on-surface-variant">
              {greetingText}
              <span className="hidden sm:inline"> • {monthLabel}</span>
            </span>
            <span className="font-display text-title-md text-on-surface sm:text-headline-md">
              Dompetin
            </span>
          </div>
        </div>

        <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Ringkasan Saldo
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Pantau arus kas harian, dompet, dan batas anggaran bulan{' '}
            {monthLabel}.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleHideBalances}
            aria-pressed={hideBalances}
            aria-label={
              hideBalances
                ? 'Tampilkan nominal saldo'
                : 'Sembunyikan nominal saldo'
            }
            title={
              hideBalances
                ? 'Tampilkan nominal saldo'
                : 'Sembunyikan nominal saldo'
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant hover:text-on-surface sm:h-10 sm:w-10"
          >
            <Icon
              name={hideBalances ? 'visibility_off' : 'visibility'}
              size={20}
            />
          </button>

          <button
            type="button"
            onClick={() => navigateTo('catat')}
            className="hidden min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-6 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container active:scale-[0.98] sm:inline-flex"
          >
            <Icon name="add_circle" size={20} />
            <span>Catat transaksi</span>
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            aria-label="Keluar akun"
            title="Keluar akun"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant hover:text-on-surface sm:h-10 sm:w-10 lg:hidden"
          >
            <Icon name="logout" size={19} />
          </button>
        </div>
      </header>

      {/* Baris Pertama: Hero Saldo Bersih + Pemasukan & Pengeluaran */}
      <section
        aria-label="Ringkasan Saldo"
        className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-12 lg:gap-4 xl:gap-6"
      >
        {/* Kartu Hero Total Saldo Bersih */}
        <div className="flex flex-col justify-between gap-4 rounded-xl bg-primary p-6 text-primary-on shadow-ambient sm:col-span-7 lg:col-span-5 lg:p-5 xl:col-span-6 xl:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-label-sm text-primary-on-container">
              Total Saldo Bersih
            </span>
            <span className="inline-flex rounded-full bg-primary-container px-3 py-1 text-label-sm text-primary-on-container sm:hidden">
              {monthLabel}
            </span>
            <span className="hidden shrink-0 rounded-full bg-primary-container px-3 py-1 text-label-sm text-primary-on-container sm:inline-flex">
              {wallets.length} Dompet Aktif
            </span>
          </div>

          <p className="font-display text-display-lg-mobile tabular-nums tracking-tight text-primary-on sm:text-display-lg">
            {maskCurrencyText(formatRupiah(totalNetBalance), hideBalances)}
          </p>

          {/* Mobile: Ringkasan Pemasukan & Pengeluaran + CTA Catat Transaksi di dalam Hero */}
          <div className="grid grid-cols-2 gap-4 border-t border-primary-on/15 pt-3 sm:hidden">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1 text-primary-on-container">
                <Icon name="arrow_downward" size={16} />
                <span className="text-label-sm">Pemasukan</span>
              </div>
              <span className="font-mono text-mono-md tabular-nums text-primary-on">
                {maskCurrencyText(
                  formatSignedRupiah(currentBudget.totalIncome, 'income'),
                  hideBalances
                )}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1 text-primary-on-container">
                <Icon name="arrow_upward" size={16} />
                <span className="text-label-sm">Pengeluaran</span>
              </div>
              <span className="font-mono text-mono-md tabular-nums text-primary-on">
                {maskCurrencyText(
                  formatSignedRupiah(currentBudget.totalSpent, 'expense'),
                  hideBalances
                )}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateTo('catat')}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-surface-container-lowest px-6 py-3 text-label-lg text-primary transition-colors duration-state ease-state hover:bg-surface-container-low active:scale-[0.98] sm:hidden"
          >
            <Icon name="add_circle" size={20} />
            <span>Catat transaksi</span>
          </button>

          {/* Tablet & Desktop: Insight Pengeluaran */}
          <p className="hidden text-body-md text-primary-on-container sm:block">
            {heroInsightText}
          </p>
        </div>

        {/* Tablet (stacked col-span-5), Desktop 1024px (2 kolom di col-span-7), Desktop >=1280px (col-span-3 + col-span-3 via xl:contents) */}
        <div className="hidden sm:col-span-5 sm:flex sm:flex-col sm:gap-4 lg:col-span-7 lg:grid lg:grid-cols-2 lg:gap-4 xl:contents">
          <article
            aria-label="Ringkasan pemasukan"
            className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-ambient lg:p-5 xl:col-span-3 xl:p-6"
          >
            <span className="text-label-sm text-on-surface-variant lg:hidden">
              Pemasukan Bulan Ini
            </span>
            <div className="hidden items-center justify-between gap-2 lg:flex">
              <span className="text-label-lg text-on-surface-variant">
                Pemasukan
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-variant text-primary xl:h-9 xl:w-9">
                <Icon name="arrow_downward" size={20} />
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <p className="font-display text-headline-md tabular-nums text-primary lg:text-[1.125rem] xl:text-headline-md">
                {maskCurrencyText(
                  formatSignedRupiah(currentBudget.totalIncome, 'income'),
                  hideBalances
                )}
              </p>
              <span className="hidden text-label-sm text-on-surface-variant lg:block">
                Bulan {monthLabel}
              </span>
            </div>
          </article>

          <article
            aria-label="Ringkasan pengeluaran"
            className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-ambient lg:p-5 xl:col-span-3 xl:p-6"
          >
            <span className="text-label-sm text-on-surface-variant lg:hidden">
              Pengeluaran Bulan Ini
            </span>
            <div className="hidden items-center justify-between gap-2 lg:flex">
              <span className="text-label-lg text-on-surface-variant">
                Pengeluaran
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-error-container text-error xl:h-9 xl:w-9">
                <Icon name="arrow_upward" size={20} />
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <p className="font-display text-headline-md tabular-nums text-error lg:text-[1.125rem] xl:text-headline-md">
                {maskCurrencyText(
                  formatSignedRupiah(currentBudget.totalSpent, 'expense'),
                  hideBalances
                )}
              </p>
              <span className="hidden text-label-sm text-on-surface-variant lg:block">
                Bulan {monthLabel}
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* Baris Kedua: Dompet Saya / Rekening & E-Wallet */}
      <section aria-label="Dompet dan Rekening" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-title-md text-on-surface lg:text-headline-md">
            <span className="sm:hidden">Dompet Saya</span>
            <span className="hidden sm:inline">Rekening &amp; E-Wallet</span>
          </h2>
          <button
            type="button"
            onClick={() => navigateTo('dompet')}
            aria-label="Kelola dompet"
            className="text-label-sm text-primary hover:underline lg:text-label-lg"
          >
            <span className="lg:hidden">Kelola</span>
            <span className="hidden lg:inline">Kelola dompet</span>
          </button>
        </div>

        {wallets.length === 0 ? (
          <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-ambient">
            <p className="font-display text-title-md text-on-surface">
              Belum ada dompet tercatat
            </p>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Tambahkan rekening bank, e-wallet, atau uang tunai agar saldo dan
              transaksi bisa mulai dipantau.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('dompet')}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
            >
              <Icon name="add_card" size={18} />
              <span>Tambah dompet pertama</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-4 sm:gap-2.5 lg:gap-4">
            {wallets.slice(0, 4).map((wallet) => (
              <button
                key={wallet.id}
                type="button"
                onClick={() => navigateTo('dompet', { walletId: wallet.id })}
                className="flex h-full flex-col justify-between gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 text-left shadow-ambient transition-colors duration-state ease-state hover:border-primary/50 lg:gap-4"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-container-low text-primary lg:h-9 lg:w-9">
                    <Icon name={WALLET_TYPE_ICONS[wallet.type]} size={18} />
                  </span>
                  <span className="text-label-sm text-on-surface-variant">
                    {SHORT_WALLET_TYPE_LABELS[wallet.type]}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <p className="truncate text-label-lg text-on-surface lg:font-display lg:text-title-md">
                    {wallet.name}
                  </p>
                  <p className="font-mono text-mono-md tabular-nums text-on-surface lg:text-mono-lg">
                    {maskCurrencyText(formatRupiah(wallet.balance), hideBalances)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Baris Ketiga: Urutan responsif (Mobile: Anggaran+Target lalu Transaksi; Tablet: Anggaran+Target kiri 6, Transaksi kanan 6; Desktop: Transaksi kiri 7, Anggaran+Target kanan 5) */}
      <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-12 sm:gap-4 lg:gap-4 xl:gap-6">
        {/* Daftar Transaksi Terbaru */}
        <section
          aria-label="Transaksi Terbaru"
          className="order-2 flex flex-col gap-2.5 sm:order-2 sm:col-span-6 sm:gap-3 sm:rounded-xl sm:border sm:border-outline-variant/40 sm:bg-surface-container-lowest sm:p-6 sm:shadow-ambient lg:order-1 lg:col-span-7 lg:gap-4 lg:p-5 xl:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="whitespace-nowrap font-display text-title-md text-on-surface lg:text-[15px] xl:text-headline-md">
              Transaksi Terbaru
            </h2>

            <button
              type="button"
              onClick={() => navigateTo('transaksi')}
              className="text-label-sm text-primary hover:underline lg:hidden"
            >
              Lihat semua
            </button>

            <div
              role="group"
              aria-label="Filter transaksi terbaru"
              className="hidden items-center gap-1 lg:flex"
            >
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'expense', label: 'Pengeluaran' },
                  { key: 'income', label: 'Pemasukan' },
                ] as const
              ).map((tab) => {
                const active = txFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTxFilter(tab.key)}
                    className={`min-h-[34px] whitespace-nowrap rounded-full px-4 py-1.5 text-label-sm font-medium transition-colors duration-state ease-state lg:px-2.5 xl:px-4 ${
                      active
                        ? 'bg-primary text-primary-on'
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-variant'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Chips untuk Mobile */}
          <div
            role="group"
            aria-label="Filter transaksi mobile"
            className="flex items-center gap-2 sm:hidden"
          >
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'expense', label: 'Pengeluaran' },
                { key: 'income', label: 'Pemasukan' },
              ] as const
            ).map((tab) => {
              const active = txFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTxFilter(tab.key)}
                  className={`min-h-[34px] rounded-full px-4 py-1.5 text-label-sm font-medium transition-colors duration-state ease-state ${
                    active
                      ? 'bg-primary text-primary-on'
                      : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {recentTransactions.length === 0 ? (
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-ambient sm:rounded-lg sm:border-0 sm:bg-surface-container-low sm:shadow-none">
              <p className="font-display text-title-md text-on-surface">
                Belum ada aktivitas bulan ini
              </p>
              <p className="mt-1 text-body-md text-on-surface-variant">
                Catat pengeluaran atau pemasukan pertama Anda dalam beberapa
                ketukan saja.
              </p>
              <button
                type="button"
                onClick={() => navigateTo('catat')}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
              >
                <Icon name="add" size={18} />
                <span>Catat transaksi</span>
              </button>
            </div>
          ) : filteredRecentTransactions.length === 0 ? (
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-ambient sm:rounded-lg sm:border-0 sm:bg-surface-container-low sm:shadow-none">
              <p className="text-body-md text-on-surface-variant">
                Belum ada transaksi{' '}
                {txFilter === 'expense' ? 'pengeluaran' : 'pemasukan'} terbaru.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-4 shadow-ambient sm:rounded-none sm:border-0 sm:bg-transparent sm:px-0 sm:shadow-none">
              <div className="divide-y divide-outline-variant/30">
                {filteredRecentTransactions.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    transaction={tx}
                    walletsMap={walletsMap}
                    compact
                    hideAmount={hideBalances}
                    hideIconOnTablet
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Kolom Anggaran & Target Tabungan */}
        <div className="order-1 flex flex-col gap-4 sm:order-1 sm:col-span-6 lg:order-2 lg:col-span-5 xl:gap-6">
          {/* Kartu Batas Belanja Bulanan */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient lg:gap-4 lg:p-5 xl:p-6">
            <header className="order-1 flex flex-wrap items-center justify-between gap-2">
              <h2 className="whitespace-nowrap font-display text-title-md text-on-surface lg:text-[15px] xl:text-title-md">
                Batas Belanja
                <span className="hidden lg:inline"> Bulanan</span>
              </h2>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-label-sm font-semibold lg:hidden ${budgetBadgeClass}`}
              >
                {budgetStatus.percentage}%
              </span>
              <span
                className={`hidden shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-label-sm font-semibold lg:inline-flex ${budgetBadgeClass}`}
              >
                {budgetStatus.label}
              </span>
            </header>

            <div
              role="progressbar"
              aria-label="Pemakaian batas belanja bulanan"
              aria-valuenow={budgetStatus.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              className="order-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-container lg:order-3"
            >
              <div
                className={`h-full rounded-full transition-all duration-surface-enter ${
                  budgetStatus.state === 'exceeded'
                    ? 'bg-error'
                    : budgetStatus.state === 'warning'
                      ? 'bg-secondary-container'
                      : 'bg-primary'
                }`}
                style={{ width: `${budgetStatus.progressWidth}%` }}
              />
            </div>

            <div className="order-3 flex items-baseline justify-between gap-2 lg:order-2">
              <p className="font-mono text-mono-md tabular-nums text-on-surface lg:text-mono-lg">
                {maskCurrencyText(
                  formatRupiah(currentBudget.totalSpent),
                  hideBalances
                )}
              </p>
              <p className="text-body-md tabular-nums text-on-surface-variant sm:text-label-sm lg:text-body-md">
                dari{' '}
                {maskCurrencyText(
                  formatRupiah(currentBudget.totalLimit),
                  hideBalances
                )}
              </p>
            </div>

            <div className="order-4 hidden flex-wrap items-center justify-between gap-2 text-body-md text-on-surface-variant lg:flex">
              <span>
                {budgetStatus.remaining !== null && budgetStatus.remaining >= 0
                  ? `Tersisa ${maskCurrencyText(formatRupiah(budgetStatus.remaining), hideBalances)} untuk ${remainingDays} hari ke depan.`
                  : budgetStatus.remaining !== null
                    ? `Melebihi batas ${maskCurrencyText(formatRupiah(Math.abs(budgetStatus.remaining)), hideBalances)}.`
                    : 'Anggaran bulanan belum dibatasi.'}
              </span>
              <button
                type="button"
                onClick={() => navigateTo('anggaran')}
                className="text-label-sm font-semibold text-primary hover:underline"
              >
                Atur anggaran
              </button>
            </div>
          </section>

          {/* Kartu Target Tabungan Prioritas */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient lg:p-5 xl:p-6">
            {priorityGoal ? (
              <>
                <header className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={savingGoalIllustration}
                      alt=""
                      aria-hidden="true"
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 shrink-0 rounded-lg border border-outline-variant/30 bg-surface-container-low object-cover"
                    />
                    <div className="flex min-w-0 flex-col">
                      <h2 className="truncate font-display text-title-md text-on-surface">
                        {priorityGoal.title}
                      </h2>
                      <p className="text-label-sm tabular-nums text-on-surface-variant">
                        Target{' '}
                        {maskCurrencyText(
                          formatRupiah(priorityGoal.targetAmount),
                          hideBalances
                        )}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 rounded-full bg-surface-container-low px-3 py-1 text-label-sm font-semibold text-secondary">
                    {goalProgressPercent}%
                  </span>
                </header>

                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-mono text-mono-md tabular-nums text-on-surface lg:text-mono-lg">
                    {maskCurrencyText(
                      formatRupiah(priorityGoal.currentAmount),
                      hideBalances
                    )}
                  </p>
                  <p className="text-label-sm tabular-nums text-on-surface-variant">
                    {goalRemainingAmount > 0
                      ? `Kurang ${maskCurrencyText(formatRupiah(goalRemainingAmount), hideBalances)}`
                      : 'Target tercapai!'}
                  </p>
                </div>

                <div
                  role="progressbar"
                  aria-label={`Progres ${priorityGoal.title}`}
                  aria-valuenow={goalProgressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container"
                >
                  <div
                    className="h-full rounded-full bg-secondary-container transition-all duration-surface-enter"
                    style={{ width: `${goalProgressPercent}%` }}
                  />
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/30 pt-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('tabungan')}
                    className="inline-flex items-center gap-1 text-label-sm text-primary hover:underline"
                  >
                    <span>Lihat semua target</span>
                    <Icon name="arrow_forward" size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedGoalForDeposit(priorityGoal)}
                    aria-label="+ Tambah tabungan"
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md bg-surface-container-low px-4 py-2 text-label-sm text-primary transition-colors duration-state ease-state hover:bg-surface-variant"
                  >
                    <Icon name="add" size={16} />
                    <span>Tambah tabungan</span>
                  </button>
                </footer>
              </>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="whitespace-nowrap font-display text-title-md text-on-surface lg:text-[15px] xl:text-title-md">
                    Target Tabungan
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigateTo('tabungan')}
                    className="shrink-0 whitespace-nowrap text-label-sm text-primary hover:underline"
                  >
                    Lihat semua target
                  </button>
                </div>
                <div className="mt-4 rounded-lg bg-surface-container-low p-4">
                  <p className="text-body-md text-on-surface-variant">
                    Belum ada target tabungan aktif. Buat target seperti Dana
                    Darurat agar progres menabung tercatat rapi.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo('tabungan')}
                    className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
                  >
                    <Icon name="flag" size={18} />
                    <span>Buat target baru</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <GoalDepositModal
        goal={selectedGoalForDeposit}
        open={Boolean(selectedGoalForDeposit)}
        onClose={() => setSelectedGoalForDeposit(null)}
      />
    </div>
  );
}
