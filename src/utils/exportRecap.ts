import type {
  FileContent,
  Image,
  Row,
  Sheet,
  SheetOptions,
} from 'write-excel-file/browser';
import {
  EXPENSE_CATEGORIES,
  WALLET_TYPE_LABELS,
  type Budget,
  type Transaction,
  type Wallet,
} from '../types/finance';
import {
  formatMonthKeyLabel,
  formatShortDateId,
  formatTimeHHMM,
  toLocalDateKey,
  toLocalMonthKey,
} from './dateGrouping';

export interface ExportRecapParams {
  transactions: Transaction[];
  wallets: Wallet[];
  walletsMap: Map<string, Wallet>;
  budget?: Budget;
  monthKey: string;
  monthLabel: string;
  ownerLabel: string;
  activeFilterLabel: string;
}

const TRANSACTION_SHEET_COLUMNS: NonNullable<
  SheetOptions<unknown>['columns']
> = [
  { width: 15 }, // A: Tanggal
  { width: 10 }, // B: Jam
  { width: 34 }, // C: Catatan Transaksi
  { width: 20 }, // D: Kategori
  { width: 22 }, // E: Dompet
  { width: 16 }, // F: Jenis
  { width: 21 }, // G: Nominal (IDR)
];

const CATEGORY_SHEET_COLUMNS: NonNullable<SheetOptions<unknown>['columns']> = [
  { width: 28 }, // A: Kategori
  { width: 16 }, // B: Jenis
  { width: 21 }, // C: Batas Anggaran
  { width: 21 }, // D: Realisasi (IDR)
  { width: 21 }, // E: Sisa Anggaran
  { width: 15 }, // F: Pemakaian
];

const WALLET_SHEET_COLUMNS: NonNullable<SheetOptions<unknown>['columns']> = [
  { width: 28 }, // A: Nama Dompet / Rekening
  { width: 19 }, // B: Tipe Akun
  { width: 21 }, // C: Saldo Awal (IDR)
  { width: 21 }, // D: Saldo Akhir (IDR)
  { width: 28 }, // E: Status
];

const IDR_NUMBER_FORMAT = '#,##0;-#,##0;0';

const FORMULA_INJECTION_TRIGGER = /^[\t\r\n ]*[=+\-@]|^[\t\r]/;

/**
 * Menetralisasi potensi CSV / Spreadsheet Formula Injection (OWASP ASVS V5.3.9)
 * pada nilai teks yang berasal dari input pengguna dengan menambahkan prefiks
 * tanda kutip tunggal (') apabila diawali karakter pemicu formula (=, +, -, @, Tab, CR).
 */
export function sanitizeSpreadsheetText(value: string): string {
  if (!value) {
    return '';
  }
  if (FORMULA_INJECTION_TRIGGER.test(value)) {
    return `'${value}`;
  }
  return value;
}

function getTransactionTypeLabel(type: Transaction['type']): string {
  if (type === 'income') return 'Pemasukan';
  if (type === 'expense') return 'Pengeluaran';
  return 'Transfer';
}

function getWalletDisplay(
  tx: Transaction,
  walletsMap: Map<string, Wallet>
): string {
  if (tx.type === 'transfer') {
    const src = walletsMap.get(tx.walletId)?.name || 'Dompet asal';
    const dst = walletsMap.get(tx.targetWalletId || '')?.name || 'Dompet tujuan';
    return `${src} -> ${dst}`;
  }
  return walletsMap.get(tx.walletId)?.name || 'Dompet';
}

function formatExportTimestampSlash(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year} ${formatTimeHHMM(date)}`;
}

function formatPeriodLineLabel(
  sortedNewestFirst: Transaction[],
  monthLabel: string,
  activeFilterLabel: string
): string {
  let rangePart = '';
  if (!monthLabel.includes('–') && sortedNewestFirst.length > 0) {
    const newest = sortedNewestFirst[0].occurredAt;
    const oldest = sortedNewestFirst[sortedNewestFirst.length - 1].occurredAt;
    if (toLocalDateKey(oldest) === toLocalDateKey(newest)) {
      rangePart = ` (${formatShortDateId(newest)})`;
    } else if (
      oldest.getFullYear() === newest.getFullYear() &&
      oldest.getMonth() === newest.getMonth()
    ) {
      const mShort = formatMonthKeyLabel(toLocalMonthKey(newest), 'short');
      rangePart = ` (${oldest.getDate()} – ${newest.getDate()} ${mShort})`;
    }
  }
  const filterSuffix =
    activeFilterLabel !== 'Semua transaksi' ? ` • Filter: ${activeFilterLabel}` : '';
  return `Periode: ${monthLabel}${rangePart}${filterSuffix}`;
}

async function renderDompetinLogoPngBlob(): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }

  let svgText = '';
  try {
    const res = await fetch('/favicon.svg');
    if (res.ok) {
      svgText = await res.text();
    }
  } catch {
    svgText = '';
  }

  if (!svgText) {
    return null;
  }

  return new Promise((resolve) => {
    const svgBlob = new Blob([svgText], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    const img = new window.Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, 128, 128);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          resolve(pngBlob);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };

    img.src = url;
  });
}

function buildTransactionSheetImages(logoBlob: Blob | null): Image[] | undefined {
  if (!logoBlob) return undefined;
  return [
    {
      content: logoBlob,
      contentType: 'image/png',
      width: 19,
      height: 19,
      dpi: 96,
      anchor: { row: 1, column: 1 },
      offsetX: 8,
      offsetY: 9,
      title: 'Dompetin',
      description: 'Ikon resmi Dompetin (favicon.svg)',
    },
  ];
}

function computeWalletNetFlowMap(
  transactions: Transaction[]
): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'income') {
      map.set(tx.walletId, (map.get(tx.walletId) || 0) + tx.amount);
    } else if (tx.type === 'expense') {
      map.set(tx.walletId, (map.get(tx.walletId) || 0) - tx.amount);
    } else if (tx.type === 'transfer') {
      map.set(tx.walletId, (map.get(tx.walletId) || 0) - tx.amount);
      if (tx.targetWalletId) {
        map.set(
          tx.targetWalletId,
          (map.get(tx.targetWalletId) || 0) + tx.amount
        );
      }
    }
  }
  return map;
}

function buildTransactionsSheet(
  params: ExportRecapParams,
  sortedTransactions: Transaction[],
  logoBlob: Blob | null
): Sheet<FileContent> {
  const {
    walletsMap,
    monthKey,
    monthLabel,
    ownerLabel,
    activeFilterLabel,
  } = params;

  const shortMonth = monthLabel.includes('–')
    ? 'Periode'
    : formatMonthKeyLabel(monthKey, 'short');
  const exportTimestamp = formatExportTimestampSlash(new Date());
  const periodLine = formatPeriodLineLabel(
    sortedTransactions,
    monthLabel,
    activeFilterLabel
  );

  const row1: Row = [
    {
      value: 'DOMPETIN - REKAP TRANSAKSI KEUANGAN',
      type: String,
      columnSpan: 4,
      fontWeight: 'bold',
      fontSize: 11,
      backgroundColor: '#F0F5F0',
      textColor: '#005F49',
      alignVertical: 'center',
      indent: logoBlob ? 3 : 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 28,
    },
    null,
    null,
    null,
    {
      value: 'Pemilik:',
      type: String,
      fontSize: 10,
      backgroundColor: '#F0F5F0',
      textColor: '#6E7A74',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 28,
    },
    {
      value: sanitizeSpreadsheetText(ownerLabel),
      type: String,
      columnSpan: 2,
      fontWeight: 'bold',
      fontSize: 10,
      backgroundColor: '#F0F5F0',
      textColor: '#181D1A',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 28,
    },
    null,
  ];

  const row2: Row = [
    {
      value: sanitizeSpreadsheetText(periodLine),
      type: String,
      columnSpan: 4,
      fontSize: 10,
      backgroundColor: '#F6FAF6',
      textColor: '#3E4944',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 24,
    },
    null,
    null,
    null,
    {
      value: 'Diekspor:',
      type: String,
      fontSize: 10,
      backgroundColor: '#F6FAF6',
      textColor: '#6E7A74',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 24,
    },
    {
      value: exportTimestamp,
      type: String,
      columnSpan: 2,
      fontSize: 10,
      backgroundColor: '#F6FAF6',
      textColor: '#3E4944',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 24,
    },
    null,
  ];

  const spacerRow3: Row = Array.from({ length: 7 }, () => ({
    value: '',
    type: String,
    borderStyle: 'thin' as const,
    borderColor: '#CBD5CF',
    height: 18,
  }));

  const headers = [
    'Tanggal',
    'Jam',
    'Catatan Transaksi',
    'Kategori',
    'Dompet',
    'Jenis',
    'Nominal (IDR)',
  ];

  const tableHeaderRow: Row = headers.map((label, idx) => ({
    value: label,
    type: String,
    fontWeight: 'bold',
    backgroundColor: '#005F49',
    textColor: '#FFFFFF',
    borderStyle: 'thin',
    borderColor: '#1E7E64',
    align: idx === 6 ? 'right' : 'left',
    indent: idx === 6 ? 0 : 1,
    alignVertical: 'center',
    height: 26,
  }));

  const hasTx = sortedTransactions.length > 0;
  const firstDataRow = 5;
  const lastDataRow = hasTx ? 4 + sortedTransactions.length : firstDataRow;

  const dataRows: Row[] = !hasTx
    ? [
        [
          {
            value: 'Tidak ada transaksi yang sesuai filter pada periode ini.',
            type: String,
            columnSpan: 7,
            textColor: '#6E7A74',
            backgroundColor: '#FFFFFF',
            align: 'center',
            alignVertical: 'center',
            borderStyle: 'thin',
            borderColor: '#CBD5CF',
            height: 44,
          },
          null,
          null,
          null,
          null,
          null,
          null,
        ],
      ]
    : sortedTransactions.map((tx) => {
        const typeLabel = getTransactionTypeLabel(tx.type);
        const signedNominal = tx.type === 'expense' ? -tx.amount : tx.amount;

        const amountColor =
          tx.type === 'expense'
            ? '#BA1A1A'
            : tx.type === 'income'
              ? '#005F49'
              : '#181D1A';

        const jenisBg =
          tx.type === 'expense'
            ? '#FFF5F4'
            : tx.type === 'income'
              ? '#EEF7F3'
              : '#F0F5F0';

        const cellBase = {
          backgroundColor: '#FFFFFF',
          borderStyle: 'thin' as const,
          borderColor: '#CBD5CF',
          alignVertical: 'center' as const,
          height: 24,
        };

        return [
          {
            ...cellBase,
            value: toLocalDateKey(tx.occurredAt),
            type: String,
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: formatTimeHHMM(tx.occurredAt),
            type: String,
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: sanitizeSpreadsheetText(tx.note?.trim() || tx.category),
            type: String,
            fontWeight: 'bold',
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: sanitizeSpreadsheetText(tx.category),
            type: String,
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: sanitizeSpreadsheetText(getWalletDisplay(tx, walletsMap)),
            type: String,
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: typeLabel,
            type: String,
            backgroundColor: jenisBg,
            textColor: amountColor,
            fontWeight: 'bold',
            indent: 1,
          },
          {
            ...cellBase,
            value: signedNominal,
            type: Number,
            format: IDR_NUMBER_FORMAT,
            align: 'right',
            textColor: amountColor,
          },
        ];
      });

  const spacerBottomRow: Row = Array.from({ length: 7 }, () => ({
    value: '',
    type: String,
    borderStyle: 'thin' as const,
    borderColor: '#CBD5CF',
    height: 18,
  }));

  const incomeSummaryRowNumber = lastDataRow + 2;
  const expenseSummaryRowNumber = incomeSummaryRowNumber + 1;

  const emptyLeadCells = (height: number): Row =>
    Array.from({ length: 4 }, () => ({
      value: '',
      type: String,
      borderStyle: 'thin' as const,
      borderColor: '#CBD5CF',
      height,
    }));

  const summaryIncomeRow: Row = [
    ...emptyLeadCells(24),
    {
      value: `Total Pemasukan (${shortMonth})`,
      type: String,
      columnSpan: 2,
      fontWeight: 'bold',
      backgroundColor: '#F0F5F0',
      textColor: '#181D1A',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 24,
    },
    null,
    hasTx
      ? {
          value: `=SUMIF(F${firstDataRow}:F${lastDataRow},"Pemasukan",G${firstDataRow}:G${lastDataRow})`,
          type: 'Formula',
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#F0F5F0',
          textColor: '#005F49',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 24,
        }
      : {
          value: 0,
          type: Number,
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#F0F5F0',
          textColor: '#005F49',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 24,
        },
  ];

  const summaryExpenseRow: Row = [
    ...emptyLeadCells(24),
    {
      value: `Total Pengeluaran (${shortMonth})`,
      type: String,
      columnSpan: 2,
      fontWeight: 'bold',
      backgroundColor: '#FFF8F7',
      textColor: '#181D1A',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 24,
    },
    null,
    hasTx
      ? {
          value: `=SUMIF(F${firstDataRow}:F${lastDataRow},"Pengeluaran",G${firstDataRow}:G${lastDataRow})`,
          type: 'Formula',
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#FFF8F7',
          textColor: '#BA1A1A',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 24,
        }
      : {
          value: 0,
          type: Number,
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#FFF8F7',
          textColor: '#BA1A1A',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 24,
        },
  ];

  const summaryNetRow: Row = [
    ...emptyLeadCells(26),
    {
      value: 'Selisih Bersih',
      type: String,
      columnSpan: 2,
      fontWeight: 'bold',
      backgroundColor: '#D9E5DE',
      textColor: '#181D1A',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      topBorderStyle: 'medium',
      topBorderColor: '#005F49',
      height: 26,
    },
    null,
    {
      value: `=G${incomeSummaryRowNumber}+G${expenseSummaryRowNumber}`,
      type: 'Formula',
      format: IDR_NUMBER_FORMAT,
      fontWeight: 'bold',
      backgroundColor: '#D9E5DE',
      textColor: '#181D1A',
      align: 'right',
      alignVertical: 'center',
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      topBorderStyle: 'medium',
      topBorderColor: '#005F49',
      height: 26,
    },
  ];

  return {
    sheet: 'Transaksi',
    data: [
      row1,
      row2,
      spacerRow3,
      tableHeaderRow,
      ...dataRows,
      spacerBottomRow,
      summaryIncomeRow,
      summaryExpenseRow,
      summaryNetRow,
    ],
    columns: TRANSACTION_SHEET_COLUMNS,
    images: buildTransactionSheetImages(logoBlob),
    autoFilter: hasTx
      ? {
          from: { row: 4, column: 1 },
          to: { row: lastDataRow, column: 7 },
        }
      : undefined,
    showGridLines: true,
    orientation: 'landscape',
  };
}

function buildCategorySummarySheet(
  params: ExportRecapParams,
  sortedTransactions: Transaction[]
): Sheet<FileContent> {
  const { monthLabel, budget } = params;

  const expenseByCategory = new Map<string, number>();
  const incomeByCategory = new Map<string, number>();

  for (const tx of sortedTransactions) {
    if (tx.type === 'expense') {
      expenseByCategory.set(
        tx.category,
        (expenseByCategory.get(tx.category) || 0) + tx.amount
      );
    } else if (tx.type === 'income') {
      incomeByCategory.set(
        tx.category,
        (incomeByCategory.get(tx.category) || 0) + tx.amount
      );
    }
  }

  const headerRow1: Row = [
    {
      value: `RINGKASAN ANGGARAN & KATEGORI - ${monthLabel.toUpperCase()}`,
      type: String,
      columnSpan: 6,
      fontWeight: 'bold',
      fontSize: 11,
      backgroundColor: '#F0F5F0',
      textColor: '#005F49',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 28,
    },
    null,
    null,
    null,
    null,
    null,
  ];

  const catHeaders = [
    'Kategori',
    'Jenis',
    'Batas Anggaran',
    'Realisasi (IDR)',
    'Sisa Anggaran',
    'Pemakaian',
  ];

  const catHeaderRow: Row = catHeaders.map((label, idx) => ({
    value: label,
    type: String,
    fontWeight: 'bold',
    backgroundColor: '#005F49',
    textColor: '#FFFFFF',
    borderStyle: 'thin',
    borderColor: '#0D7A5F',
    align: idx >= 2 ? 'right' : 'left',
    indent: idx >= 2 ? 0 : 1,
    alignVertical: 'center',
    height: 26,
  }));

  const expenseNames: string[] = [...EXPENSE_CATEGORIES];
  for (const cat of expenseByCategory.keys()) {
    if (!expenseNames.includes(cat)) {
      expenseNames.push(cat);
    }
  }

  const rows: Row[] = [];
  let currentExcelRow = 3;

  const baseCell = {
    backgroundColor: '#FFFFFF',
    borderStyle: 'thin' as const,
    borderColor: '#CBD5CF',
    alignVertical: 'center' as const,
    height: 24,
  };

  for (const cat of expenseNames) {
    const budgetItem =
      budget && cat in budget.categories
        ? budget.categories[cat as keyof typeof budget.categories]
        : undefined;
    const limit = typeof budgetItem?.limit === 'number' ? budgetItem.limit : null;
    const spentFromTx = expenseByCategory.get(cat) || 0;
    const realisasi = spentFromTx;

    const r = currentExcelRow;
    currentExcelRow += 1;

    rows.push([
      {
        ...baseCell,
        value: sanitizeSpreadsheetText(cat),
        type: String,
        fontWeight: 'bold',
        indent: 1,
        textColor: '#181D1A',
      },
      {
        ...baseCell,
        value: 'Pengeluaran',
        type: String,
        indent: 1,
        textColor: '#BA1A1A',
      },
      limit !== null
        ? {
            ...baseCell,
            value: limit,
            type: Number,
            format: IDR_NUMBER_FORMAT,
            align: 'right',
            textColor: '#181D1A',
          }
        : {
            ...baseCell,
            value: '-',
            type: String,
            align: 'right',
            textColor: '#6E7A74',
          },
      {
        ...baseCell,
        value: realisasi,
        type: Number,
        format: IDR_NUMBER_FORMAT,
        align: 'right',
        textColor: '#181D1A',
      },
      limit !== null
        ? {
            ...baseCell,
            value: `=C${r}-D${r}`,
            type: 'Formula',
            format: IDR_NUMBER_FORMAT,
            align: 'right',
            textColor: realisasi > limit ? '#BA1A1A' : '#005F49',
          }
        : {
            ...baseCell,
            value: '-',
            type: String,
            align: 'right',
            textColor: '#6E7A74',
          },
      limit !== null && limit > 0
        ? {
            ...baseCell,
            value: `=D${r}/C${r}`,
            type: 'Formula',
            format: '0.0%',
            align: 'right',
            textColor: realisasi > limit ? '#BA1A1A' : '#181D1A',
          }
        : {
            ...baseCell,
            value: '-',
            type: String,
            align: 'right',
            textColor: '#6E7A74',
          },
    ]);
  }

  const sortedIncomeCats = Array.from(incomeByCategory.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  for (const [catName, incomeTotal] of sortedIncomeCats) {
    currentExcelRow += 1;
    rows.push([
      {
        ...baseCell,
        value: sanitizeSpreadsheetText(catName),
        type: String,
        fontWeight: 'bold',
        indent: 1,
        textColor: '#181D1A',
      },
      {
        ...baseCell,
        value: 'Pemasukan',
        type: String,
        indent: 1,
        textColor: '#005F49',
      },
      {
        ...baseCell,
        value: '-',
        type: String,
        align: 'right',
        textColor: '#6E7A74',
      },
      {
        ...baseCell,
        value: incomeTotal,
        type: Number,
        format: IDR_NUMBER_FORMAT,
        align: 'right',
        textColor: '#005F49',
      },
      {
        ...baseCell,
        value: '-',
        type: String,
        align: 'right',
        textColor: '#6E7A74',
      },
      {
        ...baseCell,
        value: '-',
        type: String,
        align: 'right',
        textColor: '#6E7A74',
      },
    ]);
  }

  return {
    sheet: 'Ringkasan Kategori',
    data: [headerRow1, catHeaderRow, ...rows],
    columns: CATEGORY_SHEET_COLUMNS,
    showGridLines: true,
    orientation: 'landscape',
  };
}

function buildWalletsSheet(
  params: ExportRecapParams,
  sortedTransactions: Transaction[]
): Sheet<FileContent> {
  const { wallets } = params;
  const walletNetFlow = computeWalletNetFlowMap(sortedTransactions);
  const now = new Date();
  const todayFullLabel = `${now.getDate()} ${formatMonthKeyLabel(
    toLocalMonthKey(now),
    'long'
  ).toUpperCase()}`;

  const headerRow1: Row = [
    {
      value: `POSISI SALDO DOMPET & REKENING - PER ${todayFullLabel}`,
      type: String,
      columnSpan: 5,
      fontWeight: 'bold',
      fontSize: 11,
      backgroundColor: '#F0F5F0',
      textColor: '#005F49',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 28,
    },
    null,
    null,
    null,
    null,
  ];

  const walletHeaders = [
    'Nama Dompet / Rekening',
    'Tipe Akun',
    'Saldo Awal (IDR)',
    'Saldo Akhir (IDR)',
    'Status',
  ];

  const walletHeaderRow: Row = walletHeaders.map((label, idx) => ({
    value: label,
    type: String,
    fontWeight: 'bold',
    backgroundColor: '#005F49',
    textColor: '#FFFFFF',
    borderStyle: 'thin',
    borderColor: '#0D7A5F',
    align: idx === 2 || idx === 3 ? 'right' : 'left',
    indent: idx === 2 || idx === 3 ? 0 : 1,
    alignVertical: 'center',
    height: 26,
  }));

  const hasWallets = wallets.length > 0;
  const firstWalletRow = 3;
  const lastWalletRow = hasWallets ? 2 + wallets.length : firstWalletRow;

  const walletRows: Row[] = !hasWallets
    ? [
        [
          {
            value: 'Belum ada dompet yang terdaftar.',
            type: String,
            columnSpan: 5,
            textColor: '#6E7A74',
            backgroundColor: '#FFFFFF',
            align: 'center',
            alignVertical: 'center',
            borderStyle: 'thin',
            borderColor: '#CBD5CF',
            height: 44,
          },
          null,
          null,
          null,
          null,
        ],
      ]
    : wallets.map((w, idx) => {
        const netFlow = walletNetFlow.get(w.id) || 0;
        const openingBalance = w.balance - netFlow;
        const statusParts: string[] = [w.isActive ? 'Aktif' : 'Nonaktif'];
        if (w.accountMask?.trim()) {
          statusParts.push(w.accountMask.trim());
        } else if (idx === 0 && w.isActive) {
          statusParts.push('Rekening Utama');
        }

        const cellBase = {
          backgroundColor: '#FFFFFF',
          borderStyle: 'thin' as const,
          borderColor: '#CBD5CF',
          alignVertical: 'center' as const,
          height: 24,
        };

        return [
          {
            ...cellBase,
            value: sanitizeSpreadsheetText(w.name),
            type: String,
            fontWeight: 'bold',
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: WALLET_TYPE_LABELS[w.type],
            type: String,
            indent: 1,
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: openingBalance,
            type: Number,
            format: IDR_NUMBER_FORMAT,
            align: 'right',
            textColor: '#181D1A',
          },
          {
            ...cellBase,
            value: w.balance,
            type: Number,
            format: IDR_NUMBER_FORMAT,
            fontWeight: 'bold',
            align: 'right',
            textColor: '#005F49',
          },
          {
            ...cellBase,
            value: sanitizeSpreadsheetText(statusParts.join(' • ')),
            type: String,
            indent: 1,
            textColor: w.isActive ? '#005F49' : '#6E7A74',
          },
        ];
      });

  const totalRow: Row = [
    {
      value: 'Total Kekayaan Likuid',
      type: String,
      columnSpan: 2,
      fontWeight: 'bold',
      backgroundColor: '#D9E5DE',
      textColor: '#181D1A',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 26,
    },
    null,
    hasWallets
      ? {
          value: `=SUM(C${firstWalletRow}:C${lastWalletRow})`,
          type: 'Formula',
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#D9E5DE',
          textColor: '#181D1A',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 26,
        }
      : {
          value: 0,
          type: Number,
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#D9E5DE',
          textColor: '#181D1A',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 26,
        },
    hasWallets
      ? {
          value: `=SUM(D${firstWalletRow}:D${lastWalletRow})`,
          type: 'Formula',
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#D9E5DE',
          textColor: '#005F49',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 26,
        }
      : {
          value: 0,
          type: Number,
          format: IDR_NUMBER_FORMAT,
          fontWeight: 'bold',
          backgroundColor: '#D9E5DE',
          textColor: '#005F49',
          align: 'right',
          alignVertical: 'center',
          borderStyle: 'thin',
          borderColor: '#CBD5CF',
          height: 26,
        },
    {
      value: `${wallets.length} Dompet Terdaftar`,
      type: String,
      fontWeight: 'bold',
      backgroundColor: '#D9E5DE',
      textColor: '#005F49',
      alignVertical: 'center',
      indent: 1,
      borderStyle: 'thin',
      borderColor: '#CBD5CF',
      height: 26,
    },
  ];

  return {
    sheet: 'Saldo Dompet',
    data: [headerRow1, walletHeaderRow, ...walletRows, totalRow],
    columns: WALLET_SHEET_COLUMNS,
    showGridLines: true,
    orientation: 'landscape',
  };
}

export async function exportTransactionsToXlsx(
  params: ExportRecapParams
): Promise<void> {
  const sortedTransactions = [...params.transactions].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()
  );

  const [{ default: writeXlsxFile }, logoBlob] = await Promise.all([
    import('write-excel-file/browser'),
    renderDompetinLogoPngBlob(),
  ]);

  const sheets: Sheet<FileContent>[] = [
    buildTransactionsSheet(params, sortedTransactions, logoBlob),
    buildCategorySummarySheet(params, sortedTransactions),
    buildWalletsSheet(params, sortedTransactions),
  ];

  await writeXlsxFile(sheets, {
    fontFamily: 'Calibri',
    fontSize: 10,
  }).toFile(`Dompetin Rekap ${params.monthLabel}.xlsx`);
}
