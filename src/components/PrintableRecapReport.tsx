import type { Transaction, Wallet } from '../types/finance';
import {
  formatMonthKeyLabel,
  formatShortDateId,
  formatTimeHHMM,
  toLocalDateKey,
  toLocalMonthKey,
} from '../utils/dateGrouping';
import {
  calculateNetCashflow,
  formatRupiah,
  formatSignedRupiah,
} from '../utils/formatCurrency';
import { DompetinLogoIcon } from './DompetinLogo';

interface PrintableRecapReportProps {
  transactions: Transaction[];
  wallets: Wallet[];
  walletsMap: Map<string, Wallet>;
  monthLabel: string;
  ownerLabel: string;
  activeFilterLabel: string;
}

function formatPeriodRangeLabel(
  sortedNewestFirst: Transaction[],
  fallbackMonthLabel: string
): string {
  if (fallbackMonthLabel.includes('–')) {
    return fallbackMonthLabel;
  }
  if (sortedNewestFirst.length === 0) {
    return fallbackMonthLabel;
  }

  const newest = sortedNewestFirst[0].occurredAt;
  const oldest = sortedNewestFirst[sortedNewestFirst.length - 1].occurredAt;

  if (toLocalDateKey(oldest) === toLocalDateKey(newest)) {
    return formatShortDateId(newest);
  }

  if (
    oldest.getFullYear() === newest.getFullYear() &&
    oldest.getMonth() === newest.getMonth()
  ) {
    const monthLong = formatMonthKeyLabel(toLocalMonthKey(newest), 'long');
    return `${oldest.getDate()} – ${newest.getDate()} ${monthLong}`;
  }

  return `${formatShortDateId(oldest)} – ${formatShortDateId(newest)}`;
}

export function PrintableRecapReport({
  transactions,
  wallets,
  walletsMap,
  monthLabel,
  ownerLabel,
  activeFilterLabel,
}: PrintableRecapReportProps) {
  const sortedTransactions = [...transactions].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()
  );

  let totalIncome = 0;
  let totalSpent = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  const walletFlowMap = new Map<string, number>();

  for (const tx of sortedTransactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
      incomeCount += 1;
      walletFlowMap.set(
        tx.walletId,
        (walletFlowMap.get(tx.walletId) || 0) + tx.amount
      );
    } else if (tx.type === 'expense') {
      totalSpent += tx.amount;
      expenseCount += 1;
      walletFlowMap.set(
        tx.walletId,
        (walletFlowMap.get(tx.walletId) || 0) - tx.amount
      );
    } else if (tx.type === 'transfer') {
      walletFlowMap.set(
        tx.walletId,
        (walletFlowMap.get(tx.walletId) || 0) - tx.amount
      );
      if (tx.targetWalletId) {
        walletFlowMap.set(
          tx.targetWalletId,
          (walletFlowMap.get(tx.targetWalletId) || 0) + tx.amount
        );
      }
    }
  }

  const cashflow = calculateNetCashflow(totalIncome, totalSpent);
  const netStatusLabel =
    cashflow.status === 'surplus'
      ? 'Surplus'
      : cashflow.status === 'defisit'
        ? 'Defisit'
        : 'Seimbang';
  const savingsRatioPct =
    totalIncome > 0 && cashflow.net > 0
      ? Math.round((cashflow.net / totalIncome) * 100)
      : 0;
  const netSubLabel =
    cashflow.status === 'defisit'
      ? 'Pengeluaran melebihi pemasukan'
      : totalIncome > 0 && cashflow.net > 0
        ? `${savingsRatioPct}% rasio tabungan`
        : 'Arus kas seimbang';

  const now = new Date();
  const utcOffsetMinutes = -now.getTimezoneOffset();
  const tzLabel =
    utcOffsetMinutes === 420
      ? 'WIB'
      : utcOffsetMinutes === 480
        ? 'WITA'
        : utcOffsetMinutes === 540
          ? 'WIT'
          : 'WITA';
  const printedAt = `${formatShortDateId(now)}, ${formatTimeHHMM(now)} ${tzLabel}`;
  const periodRangeLabel = formatPeriodRangeLabel(
    sortedTransactions,
    monthLabel
  );

  return (
    <article
      aria-label="Dokumen Rekap Transaksi PDF"
      className="mx-auto hidden min-h-[296mm] w-full max-w-[794px] flex-col justify-between bg-white text-[#181D1A] print:flex"
    >
      {/* Top Accent Bar */}
      <div className="h-2 w-full bg-[#005F49]" />

      <div className="flex flex-1 flex-col gap-7 px-10 pb-8 pt-8">
        {/* Kop Laporan / Header PDF */}
        <header className="flex items-start justify-between gap-6 border-b border-[#BDC9C2]/60 pb-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              <DompetinLogoIcon size={32} className="h-8 w-8" />
              <span className="font-display text-lg font-bold tracking-tight text-[#005F49]">
                Dompetin
              </span>
              <span className="rounded bg-[#F0F5F0] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#005F49]">
                Rekap Resmi
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#181D1A]">
              Laporan Rekap Transaksi
            </h1>
            <p className="text-sm text-[#3E4944]">
              Periode:{' '}
              <strong className="font-semibold text-[#181D1A]">
                {periodRangeLabel}
              </strong>
            </p>
          </div>

          <dl className="flex flex-col gap-1 rounded-lg border border-[#BDC9C2]/40 bg-[#F6FAF6] px-4 py-3 text-right text-xs text-[#3E4944]">
            <div className="flex items-center justify-end gap-2">
              <dt className="text-[#6E7A74]">Pemilik Akun:</dt>
              <dd className="font-semibold text-[#181D1A]">{ownerLabel}</dd>
            </div>
            <div className="flex items-center justify-end gap-2">
              <dt className="text-[#6E7A74]">Tanggal Ekspor:</dt>
              <dd className="font-medium tabular-nums text-[#181D1A]">
                {printedAt}
              </dd>
            </div>
            <div className="flex items-center justify-end gap-2">
              <dt className="text-[#6E7A74]">Mata Uang:</dt>
              <dd className="font-medium text-[#181D1A]">IDR (Rp)</dd>
            </div>
            {activeFilterLabel !== 'Semua transaksi' ? (
              <div className="flex items-center justify-end gap-2">
                <dt className="text-[#6E7A74]">Filter:</dt>
                <dd className="font-medium text-[#005F49]">
                  {activeFilterLabel}
                </dd>
              </div>
            ) : null}
          </dl>
        </header>

        {/* Ringkasan Arus Kas */}
        <section aria-label="Ringkasan Periode" className="grid grid-cols-3 gap-4">
          <div className="flex flex-col gap-1 rounded-xl border border-[#D9E5DE] bg-[#F6FAF6] p-4">
            <span className="text-xs font-medium text-[#3E4944]">
              Total Pemasukan
            </span>
            <span className="font-mono text-lg font-semibold tabular-nums text-[#005F49]">
              +{formatRupiah(totalIncome)}
            </span>
            <span className="text-[11px] text-[#6E7A74]">
              {incomeCount} transaksi masuk
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-[#FFDAD6] bg-[#FFF8F7] p-4">
            <span className="text-xs font-medium text-[#3E4944]">
              Total Pengeluaran
            </span>
            <span className="font-mono text-lg font-semibold tabular-nums text-[#BA1A1A]">
              -{formatRupiah(totalSpent)}
            </span>
            <span className="text-[11px] text-[#6E7A74]">
              {expenseCount} transaksi keluar
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-[#BDC9C2]/50 bg-[#F0F5F0] p-4">
            <span className="text-xs font-medium text-[#3E4944]">
              Selisih Bersih ({netStatusLabel})
            </span>
            <span
              className={`font-mono text-lg font-semibold tabular-nums ${
                cashflow.status === 'defisit'
                  ? 'text-[#BA1A1A]'
                  : 'text-[#181D1A]'
              }`}
            >
              {cashflow.net === 0
                ? '+Rp 0'
                : formatSignedRupiah(cashflow.net, 'net')}
            </span>
            <span
              className={`text-[11px] font-medium ${
                cashflow.status === 'defisit'
                  ? 'text-[#BA1A1A]'
                  : 'text-[#005F49]'
              }`}
            >
              {netSubLabel}
            </span>
          </div>
        </section>

        {/* Ringkasan Arus per Dompet & Rekening */}
        {wallets.length > 0 ? (
          <section
            aria-label="Ringkasan Dompet"
            className="flex flex-col gap-2.5"
            style={{ breakInside: 'avoid' }}
          >
            <h2 className="font-display text-sm font-semibold text-[#181D1A]">
              Ringkasan Arus per Dompet &amp; Rekening
            </h2>
            <div className="grid grid-cols-4 gap-3">
              {wallets.map((wallet) => {
                const netWallet = walletFlowMap.get(wallet.id) || 0;
                const formatted =
                  netWallet < 0
                    ? `-${formatRupiah(Math.abs(netWallet))}`
                    : netWallet > 0
                      ? `+${formatRupiah(netWallet)}`
                      : formatRupiah(0);

                return (
                  <div
                    key={wallet.id}
                    className="flex flex-col gap-0.5 rounded-lg border border-[#BDC9C2]/50 px-3.5 py-2.5"
                  >
                    <span className="truncate text-[11px] font-medium text-[#6E7A74]">
                      {wallet.name}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        netWallet < 0 ? 'text-[#BA1A1A]' : 'text-[#181D1A]'
                      }`}
                    >
                      {formatted}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Tabel Rincian Transaksi */}
        <section
          aria-label="Rincian Transaksi"
          className="flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#181D1A]">
              Rincian Transaksi Terbaru
            </h2>
            <span className="text-[11px] text-[#6E7A74]">
              Diurutkan dari tanggal terbaru
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#BDC9C2]/60">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="divide-x divide-white/25 bg-[#005F49] text-center text-[9.5px] font-bold uppercase tracking-wide text-white">
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">
                    Tanggal &amp; Jam
                  </th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">
                    Catatan Transaksi
                  </th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">
                    Kategori
                  </th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">
                    Dompet
                  </th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">
                    Jenis
                  </th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">
                    Nominal
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#BDC9C2]/40 text-xs">
                {sortedTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="h-52 bg-white px-6 py-16 text-center align-middle text-[#6E7A74]"
                    >
                      Tidak ada transaksi yang sesuai filter pada periode ini.
                    </td>
                  </tr>
                ) : (
                  sortedTransactions.map((tx, idx) => {
                    const walletName =
                      tx.type === 'transfer'
                        ? `${walletsMap.get(tx.walletId)?.name || 'Dompet asal'} → ${walletsMap.get(tx.targetWalletId || '')?.name || 'Dompet tujuan'}`
                        : walletsMap.get(tx.walletId)?.name || 'Dompet';

                    const typeLabel =
                      tx.type === 'income'
                        ? 'Pemasukan'
                        : tx.type === 'expense'
                          ? 'Pengeluaran'
                          : 'Transfer';

                    const pillClass =
                      tx.type === 'income'
                        ? 'bg-[#D9E5DE]/60 text-[#005F49]'
                        : tx.type === 'expense'
                          ? 'bg-[#FFF0EE] text-[#BA1A1A]'
                          : 'bg-[#F0F5F0] text-[#3E4944]';

                    const amountClass =
                      tx.type === 'income'
                        ? 'text-[#005F49]'
                        : tx.type === 'expense'
                          ? 'text-[#BA1A1A]'
                          : 'text-[#181D1A]';

                    return (
                      <tr
                        key={tx.id}
                        className={`divide-x divide-[#BDC9C2]/40 ${
                          idx % 2 === 1 ? 'bg-[#F6FAF6]/60' : 'bg-white'
                        }`}
                        style={{ breakInside: 'avoid' }}
                      >
                        <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-[#3E4944]">
                          {formatShortDateId(tx.occurredAt)},{' '}
                          {formatTimeHHMM(tx.occurredAt)}
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-[#181D1A]">
                          {tx.note?.trim() || tx.category}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#3E4944]">
                          {tx.category}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#3E4944]">
                          {walletName}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass}`}
                          >
                            {typeLabel}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-3.5 py-2.5 text-right font-mono font-medium tabular-nums ${amountClass}`}
                        >
                          {formatSignedRupiah(tx.amount, tx.type)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              <tfoot>
                <tr className="border-t-2 border-[#005F49]/30 bg-[#F0F5F0] text-xs font-semibold">
                  <td colSpan={5} className="px-4 py-4 text-[#181D1A]">
                    Subtotal {sortedTransactions.length} Transaksi Ditampilkan
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-4 text-right font-mono tabular-nums ${
                      cashflow.status === 'defisit'
                        ? 'text-[#BA1A1A]'
                        : 'text-[#005F49]'
                    }`}
                  >
                    {formatSignedRupiah(cashflow.net, 'net')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Footer PDF */}
      <footer className="flex items-center justify-between border-t border-[#BDC9C2]/50 bg-[#F6FAF6]/50 px-10 py-4 text-[11px] text-[#6E7A74]">
        <span className="font-semibold text-[#005F49]">
          Dompetin - Pengelolaan Keuangan Pribadi
        </span>
        <span>Halaman 1 dari 1</span>
      </footer>
    </article>
  );
}
