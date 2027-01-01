import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ErrorStateCard } from '../../components/DataStateViews';
import { Icon } from '../../components/Icon';
import { ModalDialog } from '../../components/ModalDialog';
import { SelectInput } from '../../components/SelectInput';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import { subscribeWalletMutations } from '../../services/transactionService';
import { mergeTransactionsWithPending } from '../../services/offlineQueue';
import {
  WALLET_TYPE_ICONS,
  type Transaction,
  type Wallet,
  type WalletType,
} from '../../types/finance';
import {
  formatRelativeDateHeading,
  formatTimeHHMM,
  toLocalDateKey,
} from '../../utils/dateGrouping';
import {
  formatNominalInputDisplay,
  formatRupiah,
  formatSignedRupiah,
  parseRupiahInput,
  validateTransferRequest,
} from '../../utils/formatCurrency';

type WalletFilter = 'all' | WalletType;

const WALLET_SHORT_LABEL: Record<WalletType, string> = {
  bank: 'Rekening',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
};

const WALLET_FILTER_OPTIONS: ReadonlyArray<{
  value: WalletFilter;
  label: string;
}> = [
  { value: 'all', label: 'Semua' },
  { value: 'bank', label: 'Rekening' },
  { value: 'ewallet', label: 'E-Wallet' },
  { value: 'cash', label: 'Tunai' },
];

function getWalletSubtitle(wallet: Wallet): string {
  if (wallet.type === 'cash') {
    return wallet.accountMask
      ? `Tunai • ${wallet.accountMask}`
      : 'Dompet Fisik';
  }
  const prefix = WALLET_SHORT_LABEL[wallet.type];
  return wallet.accountMask ? `${prefix} • ${wallet.accountMask}` : prefix;
}

function getMutationRowView(tx: Transaction, walletId: string) {
  const title = tx.note?.trim() || tx.category;
  const relDate = formatRelativeDateHeading(tx.occurredAt);
  const isToday = toLocalDateKey(tx.occurredAt) === toLocalDateKey(new Date());
  const datePart = isToday
    ? `${relDate}, ${formatTimeHHMM(tx.occurredAt)}`
    : relDate;

  const typeLabel =
    tx.type === 'income'
      ? 'Pemasukan'
      : tx.type === 'expense'
        ? 'Pengeluaran'
        : 'Pindah Saldo';

  const isPositive =
    tx.type === 'income' ||
    (tx.type === 'transfer' && tx.targetWalletId === walletId);

  const amountText =
    tx.type === 'transfer'
      ? isPositive
        ? `+${formatRupiah(tx.amount)}`
        : `-${formatRupiah(tx.amount)}`
      : formatSignedRupiah(tx.amount, tx.type);

  return {
    title,
    meta: `${datePart} • ${typeLabel}`,
    isPositive,
    amountText,
  };
}

export default function DompetRekeningPage() {
  const { user } = useAuth();
  const { navigateTo, goBack } = useAppNavigation();
  const {
    wallets,
    pendingOps,
    loadingData,
    dataError,
    retryListeners,
    addWallet,
    transferFunds,
  } = useFinance();

  const [walletFilter, setWalletFilter] = useState<WalletFilter>('all');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [addOpen, setAddOpen] = useState<boolean>(false);
  const [transferOpen, setTransferOpen] = useState<boolean>(false);
  const [mutationWallet, setMutationWallet] = useState<Wallet | null>(null);

  const [detailMutations, setDetailMutations] = useState<Transaction[]>([]);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedWalletId && !wallets.some((w) => w.id === selectedWalletId)) {
      setSelectedWalletId('');
    }
  }, [wallets, selectedWalletId]);

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) || null,
    [wallets, selectedWalletId]
  );

  useEffect(() => {
    if (!user || !selectedWallet) {
      setDetailMutations([]);
      setLoadingDetail(false);
      setDetailError(null);
      return;
    }

    setLoadingDetail(true);
    setDetailError(null);

    const unsub = subscribeWalletMutations(
      user.uid,
      selectedWallet.id,
      (items) => {
        setDetailMutations(items);
        setLoadingDetail(false);
      },
      (err) => {
        setDetailError(err.message);
        setLoadingDetail(false);
      }
    );

    return () => {
      unsub();
    };
  }, [user, selectedWallet]);

  const effectiveDetailMutations = useMemo(() => {
    if (!selectedWallet) return [];
    return mergeTransactionsWithPending(detailMutations, pendingOps)
      .filter(
        (tx) =>
          tx.walletId === selectedWallet.id ||
          tx.targetWalletId === selectedWallet.id
      )
      .slice(0, 15);
  }, [detailMutations, pendingOps, selectedWallet]);

  const totals = useMemo(() => {
    let totalAll = 0;
    let totalBank = 0;
    let totalLiquid = 0;
    let positiveBase = 0;

    for (const w of wallets) {
      totalAll += w.balance;
      if (w.balance > 0) {
        positiveBase += w.balance;
      }
      if (w.type === 'bank') {
        totalBank += w.balance;
      } else {
        totalLiquid += w.balance;
      }
    }

    return { totalAll, totalBank, totalLiquid, positiveBase };
  }, [wallets]);

  const filteredWallets = useMemo(
    () =>
      walletFilter === 'all'
        ? wallets
        : wallets.filter((w) => w.type === walletFilter),
    [wallets, walletFilter]
  );

  if (loadingData) {
    return null;
  }

  if (dataError) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-headline-lg text-on-surface">
          Dompet &amp; Rekening
        </h1>
        <ErrorStateCard message={dataError} onRetry={retryListeners} />
      </div>
    );
  }

  const isEmptyWallets = wallets.length === 0;
  const canTransfer = wallets.length >= 2;

  return (
    <div className="flex flex-col gap-6">
      {/* Header Kontekstual: Mobile, Tablet, dan Desktop */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 lg:hidden">
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant"
          >
            <Icon name="arrow_back" size={20} />
          </button>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label-sm text-on-surface-variant">
              {wallets.length} Dompet Aktif
            </span>
            <span
              aria-hidden="true"
              className="truncate font-display text-title-md text-on-surface sm:text-headline-md"
            >
              Dompet &amp; Rekening
            </span>
          </div>
        </div>

        <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Dompet &amp; Rekening
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Kelola seluruh rekening bank, e-wallet, dan uang tunai Anda di satu
            tempat.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Mobile quick add icon button */}
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            aria-label="Tambah dompet baru"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-on transition-colors duration-state ease-state hover:bg-primary-container sm:hidden"
          >
            <Icon name="add" size={20} />
          </button>

          {/* Tablet & Desktop actions */}
          <button
            type="button"
            disabled={!canTransfer}
            aria-disabled={!canTransfer}
            onClick={() => setTransferOpen(true)}
            title={
              canTransfer
                ? 'Pindahkan saldo antar dompet'
                : 'Tambahkan minimal 2 dompet untuk memindahkan saldo'
            }
            className={`hidden min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-label-lg transition-colors duration-state ease-state sm:inline-flex lg:px-6 ${
              canTransfer
                ? 'border-outline-variant/50 bg-surface-container-lowest text-primary hover:bg-surface-variant'
                : 'cursor-not-allowed border-outline-variant/40 bg-surface-container-low text-on-surface-variant'
            }`}
          >
            <Icon name="swap_horiz" size={20} />
            <span>Pindah saldo</span>
          </button>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="hidden min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container sm:inline-flex lg:px-6"
          >
            <Icon name="add_circle" size={20} />
            <span>Tambah dompet</span>
          </button>
        </div>
      </header>

      {/* Banner Total Gabungan Semua Dompet */}
      <section
        aria-label="Total Gabungan Semua Akun"
        className="hero-emerald-card flex flex-col gap-4 rounded-xl bg-primary p-6 text-primary-on shadow-ambient sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 sm:block">
            <span className="text-label-sm text-primary-on-container">
              <span className="sm:hidden">Total Gabungan</span>
              <span className="hidden sm:inline lg:hidden">
                Total Gabungan Semua Akun
              </span>
              <span className="hidden lg:inline">
                Total Saldo Seluruh Dompet ({wallets.length} Aktif)
              </span>
            </span>

            <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-label-sm text-primary-on-container sm:hidden">
              {isEmptyWallets ? 'Belum Ada Akun' : 'Semua Akun'}
            </span>
          </div>

          <p className="font-display text-display-lg-mobile tabular-nums text-primary-on sm:text-display-lg">
            {formatRupiah(totals.totalAll)}
          </p>
        </div>

        {/* Mobile Quick Actions inside Banner */}
        <div className="grid grid-cols-2 gap-2 pt-1 sm:hidden">
          <button
            type="button"
            disabled={!canTransfer}
            aria-disabled={!canTransfer}
            onClick={() => setTransferOpen(true)}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-label-sm transition-colors duration-state ease-state ${
              canTransfer
                ? 'hero-cta-btn bg-surface-container-lowest text-primary hover:bg-surface-container-low'
                : 'cursor-not-allowed bg-surface-container-low text-on-surface-variant'
            }`}
          >
            <Icon name="swap_horiz" size={18} />
            <span>Pindah saldo</span>
          </button>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md bg-primary-container px-3 py-2 text-label-sm text-primary-on-container transition-opacity duration-state hover:opacity-90"
          >
            <Icon name="add_circle" size={18} />
            <span>Tambah dompet</span>
          </button>
        </div>

        {/* Tablet Right Breakdown */}
        <div className="hidden flex-col items-end gap-1 sm:flex lg:hidden">
          <span className="text-label-sm tabular-nums text-primary-on-container">
            Rekening: {formatRupiah(totals.totalBank)}
          </span>
          <span className="text-label-sm tabular-nums text-primary-on-container">
            E-Wallet &amp; Tunai: {formatRupiah(totals.totalLiquid)}
          </span>
        </div>

        {/* Desktop Right Breakdown */}
        <div className="hidden items-center gap-8 lg:flex">
          <div className="flex flex-col gap-1">
            <span className="text-label-sm text-primary-on-container">
              Rekening Bank
            </span>
            <span className="font-mono text-mono-lg tabular-nums text-primary-on">
              {formatRupiah(totals.totalBank)}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-label-sm text-primary-on-container">
              E-Wallet &amp; Tunai
            </span>
            <span className="font-mono text-mono-lg tabular-nums text-primary-on">
              {formatRupiah(totals.totalLiquid)}
            </span>
          </div>
        </div>
      </section>

      {isEmptyWallets ? (
        /* Kondisi Kosong (Empty State) sesuai Stitch */
        <section
          aria-label="Kondisi Kosong Daftar Dompet"
          className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-outline-variant/80 bg-surface-container-lowest p-8 text-center shadow-ambient sm:min-h-[420px]"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-variant text-primary">
            <Icon name="account_balance_wallet" size={32} />
          </div>

          <div className="flex max-w-[260px] flex-col gap-1 sm:max-w-md">
            <h2 className="font-display text-title-md text-on-surface sm:text-headline-md">
              Belum ada dompet tercatat
            </h2>
            <p className="text-body-md text-on-surface-variant">
              Tambahkan rekening bank, e-wallet, atau uang tunai pertamamu agar
              semua saldo dan mutasi terpantau di satu tempat.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="mt-1 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-label-lg text-primary-on transition-opacity duration-state hover:opacity-95 sm:px-6"
          >
            <Icon name="add_circle" size={20} />
            <span>Tambah Dompet Pertama</span>
          </button>

          <div className="mt-1 flex w-full max-w-md flex-wrap items-center justify-center gap-4 border-t border-outline-variant/30 pt-4 text-on-surface-variant sm:gap-6 lg:gap-8">
            <span className="inline-flex items-center gap-1.5 text-label-sm sm:text-label-lg">
              <Icon
                name="account_balance"
                size={18}
                className="text-primary"
              />
              <span className="lg:hidden">Rekening</span>
              <span className="hidden lg:inline">Rekening Bank</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-label-sm sm:text-label-lg">
              <Icon name="smartphone" size={18} className="text-primary" />
              <span>E-Wallet</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-label-sm sm:text-label-lg">
              <Icon name="payments" size={18} className="text-primary" />
              <span className="lg:hidden">Tunai</span>
              <span className="hidden lg:inline">Uang Tunai</span>
            </span>
          </div>
        </section>
      ) : (
        <>
          {/* Filter Tipe Dompet (Mobile) */}
          <div
            role="group"
            aria-label="Filter jenis dompet"
            className="flex flex-wrap items-center gap-1.5 sm:hidden"
          >
            {WALLET_FILTER_OPTIONS.map((opt) => {
              const active = walletFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWalletFilter(opt.value)}
                  className={`min-h-[34px] shrink-0 rounded-full px-4 py-1.5 text-label-sm transition-colors duration-state ease-state ${
                    active
                      ? 'bg-primary text-primary-on'
                      : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-variant'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Mobile (1-col) & Tablet (2-col) Wallet Cards */}
          <section
            aria-label="Daftar Dompet"
            className="grid grid-cols-1 items-stretch gap-2.5 sm:grid-cols-2 sm:gap-4 lg:hidden"
          >
            {filteredWallets.map((wallet, idx) => {
              const sharePercent =
                totals.positiveBase > 0 && wallet.balance > 0
                  ? Math.round((wallet.balance / totals.positiveBase) * 100)
                  : 0;
              const isPrimaryBadge = idx === 0 || sharePercent >= 50;

              return (
                <article
                  key={wallet.id}
                  className="flex h-full flex-col justify-between gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-ambient transition-colors duration-state ease-state sm:gap-4 sm:p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-primary">
                        <Icon
                          name={WALLET_TYPE_ICONS[wallet.type]}
                          size={20}
                        />
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <h2 className="truncate font-display text-title-md text-on-surface">
                          {wallet.name}
                        </h2>
                        <span className="truncate text-label-sm text-on-surface-variant">
                          {getWalletSubtitle(wallet)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full bg-surface-container-low px-2.5 py-1 text-label-sm tabular-nums ${
                        isPrimaryBadge
                          ? 'text-primary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {sharePercent}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-outline-variant/30 pt-2">
                    <span className="font-mono text-mono-lg tabular-nums text-on-surface">
                      {formatRupiah(wallet.balance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMutationWallet(wallet)}
                      className="text-label-sm text-primary hover:underline"
                    >
                      Lihat mutasi
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Desktop (lg+): Split Master-Detail Daftar dan Mutasi Dompet */}
          <section
            aria-label="Daftar dan Mutasi Dompet"
            className="hidden items-start gap-6 lg:grid lg:grid-cols-12"
          >
            {/* Left 6 cols: Selectable Wallet List */}
            <div className="col-span-6 flex flex-col gap-2.5">
              {wallets.map((wallet) => {
                const sharePercent =
                  totals.positiveBase > 0 && wallet.balance > 0
                    ? Math.round((wallet.balance / totals.positiveBase) * 100)
                    : 0;
                const isSelected = wallet.id === selectedWallet?.id;

                return (
                  <button
                    key={wallet.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedWalletId((prev) =>
                        prev === wallet.id ? '' : wallet.id
                      )
                    }
                    className={`flex items-center justify-between gap-4 rounded-xl border p-6 text-left transition-colors duration-state ease-state focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSelected
                        ? 'border-primary bg-surface-variant'
                        : 'border-outline-variant/40 bg-surface-container-lowest hover:border-primary/50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-primary ${
                          isSelected
                            ? 'bg-surface-container-lowest'
                            : 'bg-surface-container-low'
                        }`}
                      >
                        <Icon
                          name={WALLET_TYPE_ICONS[wallet.type]}
                          size={22}
                        />
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <span
                          className={`truncate font-display text-title-md ${
                            isSelected ? 'text-primary' : 'text-on-surface'
                          }`}
                        >
                          {wallet.name}
                        </span>
                        <span className="truncate text-label-sm text-on-surface-variant">
                          {getWalletSubtitle(wallet)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end">
                      <span className="font-mono text-mono-lg tabular-nums text-on-surface">
                        {formatRupiah(wallet.balance)}
                      </span>
                      <span
                        className={`text-label-sm tabular-nums ${
                          isSelected ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {sharePercent}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right 6 cols: Selected Wallet Mutasi Terakhir */}
            {selectedWallet ? (
              <div className="col-span-6 flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient">
                <div className="flex items-center justify-between gap-2 border-b border-outline-variant/30 pb-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-label-sm text-on-surface-variant">
                      Mutasi Terakhir
                    </span>
                    <h2 className="truncate font-display text-headline-md text-on-surface">
                      {selectedWallet.name}
                    </h2>
                  </div>
                  <span className="shrink-0 font-mono text-mono-lg tabular-nums text-primary">
                    {formatRupiah(selectedWallet.balance)}
                  </span>
                </div>

                {loadingDetail ? (
                  <p className="py-6 text-center text-body-md text-on-surface-variant">
                    Memuat mutasi dompet...
                  </p>
                ) : detailError ? (
                  <p
                    role="alert"
                    className="rounded-md bg-error-container px-4 py-2.5 text-body-md text-error-on-container"
                  >
                    {detailError}
                  </p>
                ) : effectiveDetailMutations.length === 0 ? (
                  <div className="rounded-lg bg-surface-container-low p-6 text-center">
                    <p className="font-display text-title-md text-on-surface">
                      Belum ada mutasi di dompet ini
                    </p>
                    <p className="mt-1 text-body-md text-on-surface-variant">
                      Transaksi yang menggunakan {selectedWallet.name} akan
                      muncul di sini.
                    </p>
                  </div>
                ) : (
                  <ul className="max-h-[320px] divide-y divide-outline-variant/30 overflow-y-auto pr-1">
                    {effectiveDetailMutations.map((tx) => {
                      const row = getMutationRowView(tx, selectedWallet.id);
                      return (
                        <li
                          key={tx.id}
                          className="flex items-center justify-between gap-4 py-3"
                        >
                          <div className="flex min-w-0 flex-col">
                            <span className="truncate text-label-lg text-on-surface">
                              {row.title}
                            </span>
                            <span className="truncate text-label-sm text-on-surface-variant">
                              {row.meta}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 font-mono text-mono-md tabular-nums ${
                              row.isPositive ? 'text-primary' : 'text-error'
                            }`}
                          >
                            {row.amountText}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="flex justify-end border-t border-outline-variant/30 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo('transaksi', { walletId: selectedWallet.id })
                    }
                    className="inline-flex items-center gap-1 text-label-lg text-primary hover:underline"
                  >
                    <span>Lihat semua di Riwayat Transaksi</span>
                    <Icon name="arrow_forward" size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="col-span-6 flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient">
                <div className="flex items-center justify-between gap-2 border-b border-outline-variant/30 pb-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-label-sm text-on-surface-variant">
                      Mutasi Terakhir
                    </span>
                    <h2 className="truncate font-display text-headline-md text-on-surface">
                      Pilih Dompet
                    </h2>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-primary">
                    <Icon name="account_balance_wallet" size={20} />
                  </span>
                </div>

                <div className="rounded-lg bg-surface-container-low p-6 text-center">
                  <p className="font-display text-title-md text-on-surface">
                    Belum ada dompet yang dipilih
                  </p>
                  <p className="mt-1 text-body-md text-on-surface-variant">
                    Klik salah satu kartu dompet di sebelah kiri untuk melihat
                    detail saldo dan mutasi terakhirnya.
                  </p>
                </div>

                <div className="flex justify-end border-t border-outline-variant/30 pt-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('transaksi')}
                    className="inline-flex items-center gap-1 text-label-lg text-primary hover:underline"
                  >
                    <span>Lihat semua di Riwayat Transaksi</span>
                    <Icon name="arrow_forward" size={16} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      <AddWalletModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreate={addWallet}
      />

      <TransferBalanceModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        wallets={wallets}
        onTransfer={transferFunds}
      />

      <WalletMutationModal
        wallet={mutationWallet}
        onClose={() => setMutationWallet(null)}
      />
    </div>
  );
}

function AddWalletModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    type: WalletType;
    accountMask?: string;
    initialBalance: number;
  }) => Promise<void>;
}) {
  const [name, setName] = useState<string>('');
  const [type, setType] = useState<WalletType>('bank');
  const [accountMask, setAccountMask] = useState<string>('');
  const [initialBalance, setInitialBalance] = useState<number>(0);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setType('bank');
      setAccountMask('');
      setInitialBalance(0);
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Nama dompet atau rekening wajib diisi.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onCreate({
        name,
        type,
        accountMask: accountMask.trim() || undefined,
        initialBalance,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menambahkan dompet baru.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Tambah Dompet Baru"
      subtitle="Catat rekening, e-wallet, atau uang tunai"
      maxWidthClass="max-w-[440px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-2 block text-label-lg text-on-surface">
            Jenis Dompet
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {(['bank', 'ewallet', 'cash'] as const).map((t) => {
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setType(t)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-label-lg transition-colors duration-state ${
                    active
                      ? 'border-primary bg-primary text-primary-on'
                      : 'border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-variant'
                  }`}
                >
                  <Icon name={WALLET_TYPE_ICONS[t]} size={18} />
                  <span>{WALLET_SHORT_LABEL[t]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="new-wallet-name"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Nama Dompet
          </label>
          <input
            id="new-wallet-name"
            type="text"
            required
            autoFocus
            maxLength={80}
            placeholder="Contoh: Bank Mandiri, Dana"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            className="min-h-[44px] w-full rounded-lg border border-outline-variant/60 bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="new-wallet-mask"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Nomor / Catatan Singkat{' '}
            <span className="font-normal text-on-surface-variant">
              (Opsional)
            </span>
          </label>
          <input
            id="new-wallet-mask"
            type="text"
            maxLength={60}
            placeholder="Contoh: •••• 1234 atau 0812-••••-5678"
            value={accountMask}
            onChange={(e) => setAccountMask(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-outline-variant/60 bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="new-wallet-balance"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Saldo Awal
          </label>
          <div className="relative flex items-center rounded-lg border border-outline-variant/60 bg-surface px-3.5 focus-within:border-primary">
            <span className="font-mono text-mono-md text-on-surface-variant">
              Rp
            </span>
            <input
              id="new-wallet-balance"
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={formatNominalInputDisplay(initialBalance)}
              onChange={(e) =>
                setInitialBalance(parseRupiahInput(e.target.value))
              }
              className="min-h-[44px] w-full bg-transparent px-2.5 font-mono text-mono-md tabular-nums text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
            />
          </div>
        </div>

        {errorMsg ? (
          <p
            role="alert"
            className="rounded-md bg-error-container px-3.5 py-2.5 text-body-md text-error-on-container"
          >
            {errorMsg}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-variant"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-lg bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Dompet'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function TransferBalanceModal({
  open,
  onClose,
  wallets,
  onTransfer,
}: {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  onTransfer: (input: {
    fromWalletId: string;
    toWalletId: string;
    amount: number;
    note?: string;
  }) => Promise<void>;
}) {
  const [fromWalletId, setFromWalletId] = useState<string>('');
  const [toWalletId, setToWalletId] = useState<string>('');
  const [amount, setAmount] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && wallets.length >= 2) {
      setFromWalletId(wallets[0].id);
      setToWalletId(wallets[1].id);
      setAmount(0);
      setNote('');
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [open, wallets]);

  const sourceWallet = wallets.find((w) => w.id === fromWalletId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErr = validateTransferRequest(
      fromWalletId,
      toWalletId,
      amount,
      sourceWallet?.balance
    );
    if (validationErr) {
      setErrorMsg(validationErr);
      if (amount <= 0) {
        amountRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onTransfer({
        fromWalletId,
        toWalletId,
        amount,
        note: note.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memindahkan saldo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Pindah Saldo"
      subtitle="Otomatis tercatat di Riwayat Transaksi tanpa ubah total saldo"
      maxWidthClass="max-w-[440px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="transfer-from"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Dari Dompet
          </label>
          <SelectInput
            id="transfer-from"
            value={fromWalletId}
            onChange={(e) => {
              const nextFrom = e.target.value;
              setFromWalletId(nextFrom);
              if (nextFrom === toWalletId) {
                const other = wallets.find((w) => w.id !== nextFrom);
                if (other) setToWalletId(other.id);
              }
              if (errorMsg) setErrorMsg(null);
            }}
            className="min-h-[44px] w-full rounded-lg border border-outline-variant/60 bg-surface pl-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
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
            htmlFor="transfer-to"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Ke Dompet
          </label>
          <SelectInput
            id="transfer-to"
            value={toWalletId}
            onChange={(e) => {
              setToWalletId(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            className="min-h-[44px] w-full rounded-lg border border-outline-variant/60 bg-surface pl-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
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
            htmlFor="transfer-amount"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Nominal
          </label>
          <div className="relative flex items-center rounded-lg border border-outline-variant/60 bg-surface px-3.5 focus-within:border-primary">
            <span className="font-mono text-mono-md text-on-surface-variant">
              Rp
            </span>
            <input
              ref={amountRef}
              id="transfer-amount"
              type="text"
              inputMode="numeric"
              autoFocus
              placeholder="500.000"
              value={formatNominalInputDisplay(amount)}
              onChange={(e) => {
                setAmount(parseRupiahInput(e.target.value));
                if (errorMsg) setErrorMsg(null);
              }}
              className="min-h-[44px] w-full bg-transparent px-2.5 font-mono text-mono-md tabular-nums text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="transfer-note"
            className="mb-1.5 block text-label-lg text-on-surface"
          >
            Catatan{' '}
            <span className="font-normal text-on-surface-variant">
              (Opsional)
            </span>
          </label>
          <input
            id="transfer-note"
            type="text"
            maxLength={280}
            placeholder="Contoh: Top up bulanan atau Tarik tunai"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-outline-variant/60 bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none"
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

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-variant"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-lg bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? 'Memindahkan...' : 'Pindahkan Saldo'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function WalletMutationModal({
  wallet,
  onClose,
}: {
  wallet: Wallet | null;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { pendingOps } = useFinance();
  const { navigateTo } = useAppNavigation();
  const [mutations, setMutations] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveMutations = useMemo(() => {
    if (!wallet) return [];
    return mergeTransactionsWithPending(mutations, pendingOps)
      .filter(
        (tx) => tx.walletId === wallet.id || tx.targetWalletId === wallet.id
      )
      .slice(0, 15);
  }, [mutations, pendingOps, wallet]);

  useEffect(() => {
    if (!wallet || !user) return;
    setLoading(true);
    setErrorMsg(null);

    const unsub = subscribeWalletMutations(
      user.uid,
      wallet.id,
      (items) => {
        setMutations(items);
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err.message);
        setLoading(false);
      }
    );

    return () => {
      unsub();
    };
  }, [wallet, user]);

  if (!wallet) return null;

  return (
    <ModalDialog
      open={Boolean(wallet)}
      onClose={onClose}
      title={wallet.name}
      subtitle="Mutasi Terakhir"
      maxWidthClass="max-w-[460px]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-4 py-3">
          <span className="text-label-sm text-on-surface-variant">
            Saldo Saat Ini
          </span>
          <span className="font-mono text-mono-lg tabular-nums text-primary">
            {formatRupiah(wallet.balance)}
          </span>
        </div>

        {loading ? (
          <p className="py-6 text-center text-body-md text-on-surface-variant">
            Memuat mutasi dompet...
          </p>
        ) : errorMsg ? (
          <p
            role="alert"
            className="rounded-md bg-error-container px-3.5 py-2.5 text-body-md text-error-on-container"
          >
            {errorMsg}
          </p>
        ) : effectiveMutations.length === 0 ? (
          <div className="rounded-lg bg-surface-container-low p-6 text-center">
            <p className="font-display text-title-md text-on-surface">
              Belum ada mutasi di dompet ini
            </p>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Transaksi yang menggunakan {wallet.name} akan muncul secara
              kronologis di sini.
            </p>
          </div>
        ) : (
          <ul className="max-h-[280px] divide-y divide-outline-variant/30 overflow-y-auto pr-1">
            {effectiveMutations.map((tx) => {
              const row = getMutationRowView(tx, wallet.id);
              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-label-lg text-on-surface">
                      {row.title}
                    </span>
                    <span className="truncate text-label-sm text-on-surface-variant">
                      {row.meta}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-mono-md tabular-nums ${
                      row.isPositive ? 'text-primary' : 'text-error'
                    }`}
                  >
                    {row.amountText}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-col gap-2.5 border-t border-outline-variant/30 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigateTo('transaksi', { walletId: wallet.id });
            }}
            className="inline-flex w-full items-center justify-center gap-1 py-2 text-label-lg text-primary hover:underline sm:w-auto"
          >
            <span>Lihat semua di Riwayat Transaksi</span>
            <Icon name="arrow_forward" size={16} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-lg bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-opacity hover:opacity-95 sm:w-auto"
          >
            Tutup
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
