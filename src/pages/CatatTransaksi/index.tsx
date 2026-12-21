import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { EmptyStateCard } from '../../components/DataStateViews';
import { Icon } from '../../components/Icon';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import {
  CATEGORY_ICONS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  WALLET_TYPE_ICONS,
} from '../../types/finance';
import {
  formatMonthKeyLabel,
  resolveQuickDateChoice,
} from '../../utils/dateGrouping';
import {
  formatNominalInputDisplay,
  formatRupiah,
  parseRupiahInput,
  validatePositiveNominal,
} from '../../utils/formatCurrency';

const QUICK_AMOUNT_CHIPS = [
  { label: '+10rb', desktopLabel: '+Rp 10.000', value: 10000 },
  { label: '+25rb', desktopLabel: '+Rp 25.000', value: 25000 },
  { label: '+50rb', desktopLabel: '+Rp 50.000', value: 50000 },
  { label: '+100rb', desktopLabel: '+Rp 100.000', value: 100000 },
] as const;

const TX_CATEGORY_ICONS: Record<string, string> = {
  ...CATEGORY_ICONS,
  'Uang Saku': 'account_balance_wallet',
  Gaji: 'payments',
  Lainnya: 'more_horiz',
};

export default function CatatTransaksiPage() {
  const { navigateTo, goBack } = useAppNavigation();
  const { wallets, currentMonthKey, loadingData, addTransaction } =
    useFinance();

  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState<number>(0);
  const [walletId, setWalletId] = useState<string>('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [dateChoice, setDateChoice] = useState<'today' | 'yesterday'>('today');
  const [note, setNote] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!walletId && wallets.length > 0) {
      const preferred =
        wallets.find((w) => w.type === 'ewallet') || wallets[0];
      setWalletId(preferred.id);
    }
  }, [wallets, walletId]);

  const currentMonthLong = useMemo(
    () => formatMonthKeyLabel(currentMonthKey, 'long'),
    [currentMonthKey]
  );

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === walletId) || wallets[0] || null,
    [wallets, walletId]
  );

  const currentBalance = selectedWallet?.balance ?? 0;
  const estimatedAfterBalance =
    txType === 'expense' ? currentBalance - amount : currentBalance + amount;

  const handleSwitchType = (nextType: 'expense' | 'income') => {
    setTxType(nextType);
    setCategory(
      nextType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]
    );
    setErrorMsg(null);
  };

  const categoriesList =
    txType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nominalError = validatePositiveNominal(amount);
    if (nominalError) {
      setErrorMsg(nominalError);
      amountInputRef.current?.focus();
      return;
    }

    if (!walletId) {
      setErrorMsg('Pilih dompet terlebih dulu sebelum menyimpan.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await addTransaction({
        type: txType,
        amount,
        walletId,
        category,
        note: note.trim() || undefined,
        occurredAt: resolveQuickDateChoice(dateChoice),
      });
      navigateTo('beranda');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface pb-24 sm:pb-6">
      {/* Header Kontekstual: Mobile (icon bulat), Tablet (Kembali + Judul), Desktop (3 kolom: Kembali | Real-Time Pill | Riwayat) */}
      <header className="w-full sm:border-b sm:border-outline-variant/40 lg:bg-surface-container-lowest">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-page-margin pb-3 pt-4 sm:px-6 sm:py-3.5 lg:grid lg:grid-cols-3 lg:px-8">
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant/40 bg-surface-container-lowest text-on-surface transition-colors duration-state ease-state hover:bg-surface-variant sm:h-auto sm:w-auto sm:min-h-[44px] sm:gap-2 sm:rounded-md sm:border-0 sm:bg-transparent sm:px-2 sm:py-1.5 sm:text-label-lg sm:text-on-surface-variant sm:hover:bg-surface-container-low sm:hover:text-primary lg:justify-self-start lg:px-0 lg:hover:bg-transparent"
          >
            <Icon name="arrow_back" size={20} />
            <span className="hidden sm:inline">Kembali</span>
          </button>

          <span
            aria-hidden="true"
            className="font-display text-title-md text-on-surface sm:text-headline-md lg:hidden"
          >
            Catat transaksi
          </span>

          <div className="hidden items-center gap-1.5 justify-self-center rounded-full border border-outline-variant/40 bg-surface-container-low px-4 py-1.5 lg:inline-flex">
            <Icon name="cloud_done" size={16} className="text-primary" />
            <span className="text-label-sm text-on-surface-variant">
              Pencatatan Real-Time • {currentMonthLong}
            </span>
          </div>

          <div className="h-10 w-10 sm:w-16 lg:hidden" aria-hidden="true" />

          <div className="hidden items-center gap-4 justify-self-end lg:flex">
            <button
              type="button"
              onClick={() => navigateTo('transaksi')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 py-1.5 text-label-lg text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-container-low hover:text-primary"
            >
              <Icon name="receipt_long" size={18} />
              <span>Riwayat</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-page-margin pt-2 sm:px-6 sm:pt-5 lg:px-8 lg:py-5">
        <div className="sr-only lg:not-sr-only lg:flex lg:items-end lg:justify-between lg:gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-lg text-on-surface">
              Catat transaksi
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Pilih jenis transaksi, isi nominal, lalu tentukan dompet dan
              kategorinya dalam hitungan detik.
            </p>
          </div>

          <span className="shrink-0 rounded-full border border-outline-variant/40 bg-surface-container-lowest px-4 py-1.5 text-label-sm text-on-surface-variant">
            {currentMonthLong} • {wallets.length} Dompet Aktif
          </span>
        </div>

        {loadingData ? null : wallets.length === 0 ? (
          <EmptyStateCard
            icon="account_balance_wallet"
            title="Tambahkan dompet terlebih dulu"
            description="Transaksi membutuhkan dompet sumber atau tujuan dana agar saldo Anda selalu terhitung akurat."
            action={
              <button
                type="button"
                onClick={() => navigateTo('dompet')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
              >
                <Icon name="add_card" size={18} />
                <span>Tambah dompet pertama</span>
              </button>
            }
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-start"
          >
            {/* Blok 1: Switcher Jenis + Kartu Input Nominal (Mobile #1, Tablet/Desktop Kiri Atas 7 col) */}
            <div className="order-1 flex flex-col gap-4 sm:col-span-7 lg:gap-6">
              <div
                role="tablist"
                aria-label="Jenis transaksi"
                className="grid grid-cols-2 gap-1 rounded-xl bg-surface-container-low p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={txType === 'expense'}
                  onClick={() => handleSwitchType('expense')}
                  className={`min-h-[44px] rounded-md px-4 py-2.5 text-label-lg transition-colors duration-state ease-state ${
                    txType === 'expense'
                      ? 'bg-surface-container-lowest text-error shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={txType === 'income'}
                  onClick={() => handleSwitchType('income')}
                  className={`min-h-[44px] rounded-md px-4 py-2.5 text-label-lg transition-colors duration-state ease-state ${
                    txType === 'income'
                      ? 'bg-surface-container-lowest text-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Pemasukan
                </button>
              </div>

              <section
                aria-label="Nominal Transaksi"
                className="flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="tx-nominal-input"
                    className="text-label-sm text-on-surface-variant lg:text-label-lg"
                  >
                    <span className="lg:hidden">Masukkan Nominal</span>
                    <span className="hidden lg:inline">
                      Nominal {txType === 'expense' ? 'Transaksi' : 'Pemasukan'}
                    </span>
                  </label>
                  <span
                    className={`rounded-full px-3 py-0.5 text-label-sm font-semibold ${
                      txType === 'expense'
                        ? 'bg-error-container text-error'
                        : 'bg-surface-variant text-primary'
                    }`}
                  >
                    {txType === 'expense' ? 'Keluar' : 'Masuk'}
                  </span>
                </div>

                <div
                  className={`flex items-baseline gap-2 border-b pb-2 transition-colors duration-state ${
                    errorMsg && amount <= 0
                      ? 'border-error'
                      : 'border-outline-variant/50 focus-within:border-primary'
                  }`}
                >
                  <span className="font-display text-headline-md text-on-surface-variant lg:text-headline-lg">
                    Rp
                  </span>
                  <input
                    ref={amountInputRef}
                    id="tx-nominal-input"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    placeholder="0"
                    aria-invalid={Boolean(errorMsg && amount <= 0)}
                    value={formatNominalInputDisplay(amount)}
                    onChange={(e) => {
                      setAmount(parseRupiahInput(e.target.value));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="min-h-[44px] w-full border-0 bg-transparent p-0 font-display text-display-lg-mobile tabular-nums text-on-surface placeholder:text-on-surface-variant/45 focus:outline-none focus:ring-0 sm:text-display-lg"
                  />
                </div>

                <div
                  aria-label="Pilihan nominal cepat"
                  className="flex flex-wrap items-center gap-1.5 lg:gap-2"
                >
                  {QUICK_AMOUNT_CHIPS.map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      aria-label={chip.label}
                      onClick={() => {
                        setAmount((prev) => prev + chip.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="min-h-[36px] rounded-full bg-surface-container-low px-3 py-1.5 text-label-sm tabular-nums text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant hover:text-on-surface lg:px-4"
                    >
                      <span className="lg:hidden">{chip.label}</span>
                      <span className="hidden lg:inline">
                        {chip.desktopLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Blok 2: Sumber Dana / Tujuan Dompet (Mobile #2 di luar kartu, Tablet/Desktop Kanan Atas 5 col) */}
            <section
              aria-label="Pilih Dompet"
              className="order-2 flex flex-col gap-2.5 sm:col-span-5 sm:gap-3 sm:rounded-xl sm:border sm:border-outline-variant/40 sm:bg-surface-container-lowest sm:p-6 sm:shadow-ambient lg:gap-4"
            >
              <h2 className="font-display text-title-md text-on-surface">
                {txType === 'expense' ? 'Sumber Dana' : 'Tujuan Dompet'}
              </h2>

              <div className="grid grid-cols-2 items-stretch gap-2.5 sm:grid-cols-1 sm:gap-2">
                {wallets.map((w) => {
                  const selected = walletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setWalletId(w.id);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className={`flex h-full min-h-[52px] flex-col justify-between gap-1 rounded-xl border p-4 text-left transition-colors duration-state ease-state sm:min-h-[48px] sm:flex-row sm:items-center sm:gap-2 ${
                        selected
                          ? 'border-primary bg-surface-variant text-on-surface'
                          : 'border-outline-variant/40 bg-surface-container-lowest text-on-surface hover:border-primary/50 sm:border-transparent sm:bg-surface-container-low lg:border-outline-variant/40'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-start sm:gap-2">
                        <span
                          className={`hidden shrink-0 lg:inline-flex ${
                            selected
                              ? 'text-primary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          <Icon name={WALLET_TYPE_ICONS[w.type]} size={20} />
                        </span>
                        <span
                          className={`truncate text-label-lg ${
                            selected ? 'text-primary' : 'text-on-surface'
                          }`}
                        >
                          {w.name}
                        </span>
                        <span
                          className={`shrink-0 sm:hidden ${
                            selected
                              ? 'text-primary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          <Icon
                            name={
                              selected
                                ? 'check_circle'
                                : WALLET_TYPE_ICONS[w.type]
                            }
                            size={18}
                            filled={selected}
                          />
                        </span>
                      </div>

                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          selected
                            ? 'text-on-surface'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {formatRupiah(w.balance)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Blok 3: Kategori (Mobile #3 di luar kartu, Tablet/Desktop Kiri Tengah 7 col) */}
            <section
              aria-label="Pilih Kategori"
              className="order-3 flex flex-col gap-2.5 sm:col-span-7 sm:gap-3 sm:rounded-xl sm:border sm:border-outline-variant/40 sm:bg-surface-container-lowest sm:p-6 sm:shadow-ambient lg:gap-4"
            >
              <h2 className="font-display text-title-md text-on-surface">
                Kategori
              </h2>

              <div className="grid grid-cols-3 items-stretch gap-2">
                {categoriesList.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(cat)}
                      className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl p-4 transition-colors duration-state ease-state lg:flex-row lg:justify-start lg:gap-2 lg:px-4 lg:py-3 ${
                        active
                          ? 'bg-primary text-primary-on'
                          : 'border border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low sm:border-0 sm:bg-surface-container-low lg:hover:bg-surface-variant'
                      }`}
                    >
                      <Icon
                        name={TX_CATEGORY_ICONS[cat] || 'category'}
                        size={20}
                      />
                      <span className="truncate text-label-sm lg:text-label-lg">
                        {cat}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Blok 4: Waktu, Catatan & Simpan (Mobile #4 + Bottom CTA bar, Tablet Kanan Bawah 5 col, Desktop Kanan Bawah span-2) */}
            <section
              aria-label="Waktu, Catatan dan Simpan"
              className="order-4 flex flex-col justify-between gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-ambient sm:col-span-5 sm:p-6 lg:row-span-2 lg:h-full"
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-label-lg text-on-surface">Waktu</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={dateChoice === 'today'}
                      onClick={() => setDateChoice('today')}
                      className={`min-h-[32px] rounded-full px-3 py-1 text-label-sm transition-colors duration-state ease-state ${
                        dateChoice === 'today'
                          ? 'bg-primary text-primary-on'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Hari ini
                    </button>
                    <button
                      type="button"
                      aria-pressed={dateChoice === 'yesterday'}
                      onClick={() => setDateChoice('yesterday')}
                      className={`min-h-[32px] rounded-full px-3 py-1 text-label-sm transition-colors duration-state ease-state ${
                        dateChoice === 'yesterday'
                          ? 'bg-primary text-primary-on'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Kemarin
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="tx-note-input"
                    className="text-label-sm text-on-surface-variant"
                  >
                    Catatan (opsional)
                  </label>
                  <input
                    id="tx-note-input"
                    type="text"
                    maxLength={280}
                    enterKeyHint="done"
                    placeholder="Misal: Makan siang nasi padang"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/55 focus:border-primary focus:outline-none"
                  />
                </div>

                {errorMsg ? (
                  <div
                    role="alert"
                    className="flex items-start gap-1.5 rounded-md bg-error-container px-4 py-2.5 text-body-md text-error-on-container"
                  >
                    <Icon
                      name="error"
                      size={18}
                      className="mt-0.5 shrink-0"
                    />
                    <span>{errorMsg}</span>
                  </div>
                ) : null}
              </div>

              <div className="fixed inset-x-0 bottom-0 z-20 border-t border-outline-variant/40 bg-surface-container-lowest px-page-margin py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:static sm:border-0 sm:bg-transparent sm:p-0">
                <div className="w-full">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container active:scale-[0.98] disabled:opacity-60 sm:py-3 lg:py-3.5"
                  >
                    <Icon name="check" size={20} />
                    <span>
                      {submitting
                        ? 'Menyimpan transaksi...'
                        : 'Simpan transaksi'}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* Blok 5: Ringkasan & Dampak Saldo (Desktop Kiri Bawah 7 col, sesuai CatatTransaksiWeb terbaru) */}
            <section
              aria-label="Ringkasan Transaksi"
              className="order-5 hidden flex-col justify-between gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient lg:col-span-7 lg:flex"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-title-md text-on-surface">
                  Ringkasan Transaksi
                </h2>
                <span className="rounded-full bg-surface-container-low px-3 py-1 text-label-sm text-on-surface-variant">
                  {category} • {selectedWallet?.name || 'Pilih Dompet'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-outline-variant/30 pt-3">
                <div className="flex flex-col gap-1">
                  <span className="text-label-sm text-on-surface-variant">
                    Saldo Saat Ini
                  </span>
                  <span className="font-mono text-mono-md tabular-nums text-on-surface">
                    {formatRupiah(currentBalance)}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-label-sm text-on-surface-variant">
                    Nominal Dicatat
                  </span>
                  <span
                    className={`font-mono text-mono-md tabular-nums ${
                      txType === 'expense' ? 'text-error' : 'text-primary'
                    }`}
                  >
                    {txType === 'expense' ? '-Rp ' : '+Rp '}
                    {formatNominalInputDisplay(amount) || '0'}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-label-sm text-on-surface-variant">
                    Estimasi Saldo Akhir
                  </span>
                  <span
                    className={`font-mono text-mono-md tabular-nums ${
                      estimatedAfterBalance < 0 ? 'text-error' : 'text-primary'
                    }`}
                  >
                    {formatRupiah(estimatedAfterBalance)}
                  </span>
                </div>
              </div>
            </section>
          </form>
        )}
      </main>
    </div>
  );
}
