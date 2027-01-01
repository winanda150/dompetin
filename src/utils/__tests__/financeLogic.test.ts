import { describe, expect, it } from 'vitest';
import {
  calculateNetCashflow,
  formatNominalInputDisplay,
  formatRupiah,
  formatSignedRupiah,
  getBudgetStatus,
  parseRupiahInput,
  validatePositiveNominal,
  validateTransferRequest,
} from '../formatCurrency';
import {
  formatPeriodLabel,
  formatRelativeDateHeading,
  getMonthKeysInRange,
  getPresetDateRange,
  getRecentMonthOptions,
  groupTransactionsByDate,
  isTransactionInPeriod,
  resolveQuickDateChoice,
  toLocalMonthKey,
} from '../dateGrouping';
import { toHdAvatarUrl } from '../../components/UserAvatar';
import {
  normalizeBudget,
  normalizeSavingGoal,
  normalizeSeasonalHolidayConfig,
  normalizeTransaction,
  normalizeUserProfile,
  normalizeWallet,
} from '../../services/schemaValidators';
import { sanitizeSpreadsheetText } from '../exportRecap';
import {
  hasBudgetSpentMismatch,
  reconcileBudgetWithTransactions,
} from '../../services/budgetService';
import { createEmptyBudget, type Transaction } from '../../types/finance';

describe('formatCurrency & aturan kalkulasi bisnis', () => {
  it('memformat nominal Rupiah integer dengan pemisah titik dan penanda +/-', () => {
    expect(formatRupiah(18450000)).toBe('Rp 18.450.000');
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(-3150000)).toBe('-Rp 3.150.000');

    expect(formatSignedRupiah(9850000, 'income')).toBe('+Rp 9.850.000');
    expect(formatSignedRupiah(28000, 'expense')).toBe('-Rp 28.000');
    expect(formatSignedRupiah(500000, 'transfer')).toBe('Rp 500.000');
    expect(formatSignedRupiah(6700000, 'net')).toBe('+Rp 6.700.000');
    expect(formatSignedRupiah(-250000, 'net')).toBe('-Rp 250.000');
    expect(formatSignedRupiah(0, 'net')).toBe('Rp 0');
  });

  it('mem-parsing input angka Rupiah ke integer positif aman', () => {
    expect(parseRupiahInput('Rp 45.000')).toBe(45000);
    expect(parseRupiahInput('0')).toBe(0);
    expect(parseRupiahInput('')).toBe(0);
    expect(formatNominalInputDisplay(125750000)).toBe('125.750.000');
    expect(formatNominalInputDisplay(0)).toBe('');
  });

  it('menghitung selisih arus kas surplus, defisit, dan seimbang', () => {
    expect(calculateNetCashflow(9850000, 3150000)).toEqual({
      net: 6700000,
      status: 'surplus',
    });
    expect(calculateNetCashflow(2000000, 2450000)).toEqual({
      net: -450000,
      status: 'defisit',
    });
    expect(calculateNetCashflow(1500000, 1500000)).toEqual({
      net: 0,
      status: 'seimbang',
    });
  });

  it('menentukan status anggaran < 85%, 85%-99%, >= 100%, dan tanpa batas', () => {
    const normal = getBudgetStatus(1120000, 2000000);
    expect(normal.state).toBe('normal');
    expect(normal.label).toBe('Aman');
    expect(normal.percentage).toBe(56);
    expect(normal.remaining).toBe(880000);

    const nearLimit = getBudgetStatus(910000, 1000000);
    expect(nearLimit.state).toBe('warning');
    expect(nearLimit.label).toBe('Mendekati batas');
    expect(nearLimit.percentage).toBe(91);

    const exact85 = getBudgetStatus(850000, 1000000);
    expect(exact85.state).toBe('warning');
    expect(exact85.label).toBe('Mendekati batas');

    const exceeded = getBudgetStatus(1050000, 1000000);
    expect(exceeded.state).toBe('exceeded');
    expect(exceeded.label).toBe('Melewati batas');
    expect(exceeded.remaining).toBe(-50000);

    const unbounded = getBudgetStatus(120000, null);
    expect(unbounded.state).toBe('unbounded');
    expect(unbounded.label).toBe('Tanpa batas');
    expect(unbounded.remaining).toBeNull();
  });

  it('menolak nominal <= 0 dan memvalidasi pindah saldo antar dompet berbeda', () => {
    expect(validatePositiveNominal(0)).not.toBeNull();
    expect(validatePositiveNominal(-10000)).not.toBeNull();
    expect(validatePositiveNominal(25000)).toBeNull();

    expect(validateTransferRequest('bca_01', 'bca_01', 50000)).toContain(
      'berbeda'
    );
    expect(validateTransferRequest('bca_01', 'gopay_01', 0)).not.toBeNull();
    expect(
      validateTransferRequest('bca_01', 'gopay_01', 500000, 200000)
    ).toContain('tidak mencukupi');
    expect(
      validateTransferRequest('bca_01', 'gopay_01', 250000, 1000000)
    ).toBeNull();
  });
});

describe('dateGrouping & monthKey zona waktu lokal', () => {
  it('menjaga monthKey tetap pada bulan lokal saat transaksi pukul 23:45 akhir bulan', () => {
    const lateNightEndOfMonth = new Date(2026, 11, 31, 23, 45, 0); // 31 Des 2026 23:45 lokal
    expect(toLocalMonthKey(lateNightEndOfMonth)).toBe('2026-12');
  });

  it('menangani pergantian tahun dan bulan kabisat pada opsi periode & pilihan Kemarin', () => {
    const janFirst = new Date(2027, 0, 1, 8, 30, 0);
    const yesterdayFromJan1 = resolveQuickDateChoice('yesterday', janFirst);
    expect(toLocalMonthKey(yesterdayFromJan1)).toBe('2026-12');
    expect(yesterdayFromJan1.getDate()).toBe(31);

    const marchFirstLeap = new Date(2028, 2, 1, 10, 0, 0); // 2028 tahun kabisat
    const febLeapDay = resolveQuickDateChoice('yesterday', marchFirstLeap);
    expect(toLocalMonthKey(febLeapDay)).toBe('2028-02');
    expect(febLeapDay.getDate()).toBe(29);

    const dec2026Options = getRecentMonthOptions(new Date(2026, 11, 9), 3);
    expect(dec2026Options).toEqual([
      { monthKey: '2026-12', label: 'Des 2026' },
      { monthKey: '2026-11', label: 'Nov 2026' },
      { monthKey: '2026-10', label: 'Okt 2026' },
    ]);
  });

  it('mengelompokkan tanggal menjadi Hari ini, Kemarin, dan format pendek Indonesia', () => {
    const ref = new Date(2026, 11, 9, 14, 0, 0); // 9 Des 2026
    const todayTxDate = new Date(2026, 11, 9, 9, 15, 0);
    const yesterdayTxDate = new Date(2026, 11, 8, 19, 0, 0);
    const olderTxDate = new Date(2026, 11, 1, 12, 0, 0);

    expect(formatRelativeDateHeading(todayTxDate, ref)).toBe('Hari ini');
    expect(formatRelativeDateHeading(yesterdayTxDate, ref)).toBe('Kemarin');
    expect(formatRelativeDateHeading(olderTxDate, ref)).toBe('1 Des 2026');

    const sampleList: Transaction[] = [
      {
        id: '1',
        type: 'expense',
        amount: 15000,
        walletId: 'gopay_01',
        targetWalletId: null,
        category: 'Minuman',
        occurredAt: olderTxDate,
        monthKey: '2026-12',
        createdAt: olderTxDate,
      },
      {
        id: '2',
        type: 'expense',
        amount: 28000,
        walletId: 'gopay_01',
        targetWalletId: null,
        category: 'Makanan',
        occurredAt: todayTxDate,
        monthKey: '2026-12',
        createdAt: todayTxDate,
      },
    ];

    const groups = groupTransactionsByDate(sampleList, ref);
    expect(groups.map((g) => g.label)).toEqual(['Hari ini', '1 Des 2026']);
  });
});

describe('schemaValidators normalisasi dokumen Firestore', () => {
  it('menormalisasi dokumen wallet dengan tipe, saldo bulat, dan fallback aman', () => {
    const wallet = normalizeWallet('bca_01', {
      name: '  Bank BCA  ',
      type: 'bank',
      accountMask: ' •••• 4821 ',
      balance: 12800000.4,
      isActive: true,
    });
    expect(wallet.id).toBe('bca_01');
    expect(wallet.name).toBe('Bank BCA');
    expect(wallet.type).toBe('bank');
    expect(wallet.accountMask).toBe('•••• 4821');
    expect(wallet.balance).toBe(12800000);
    expect(wallet.isActive).toBe(true);

    const fallbackWallet = normalizeWallet('w_2', { type: 'unknown' });
    expect(fallbackWallet.name).toBe('Dompet');
    expect(fallbackWallet.type).toBe('cash');
    expect(fallbackWallet.balance).toBe(0);
  });

  it('menormalisasi transaksi dan memastikan kategori Lainnya tidak memiliki batas anggaran', () => {
    const tx = normalizeTransaction('tx_1', {
      type: 'transfer',
      amount: 300000,
      walletId: 'bca_01',
      targetWalletId: 'gopay_01',
      category: 'Pindah Saldo',
      occurredAt: '2026-12-09T10:00:00',
    });
    expect(tx.type).toBe('transfer');
    expect(tx.targetWalletId).toBe('gopay_01');
    expect(tx.monthKey).toBe('2026-12');

    const budget = normalizeBudget('2026-12', {
      totalSpent: 3150000,
      totalIncome: 9850000,
      categories: {
        Makanan: { limit: 2000000, spent: 1120000 },
        Lainnya: { limit: 500000, spent: 120000 },
      },
    });
    expect(budget.categories.Makanan.limit).toBe(2000000);
    expect(budget.categories.Lainnya.limit).toBeNull();

    const goal = normalizeSavingGoal('g_1', {
      title: 'Dana Darurat',
      targetAmount: 25000000,
      currentAmount: 17000000,
      deadlineLabel: 'Maret 2027',
    });
    expect(goal.title).toBe('Dana Darurat');
    expect(goal.targetAmount).toBe(25000000);
    expect(goal.currentAmount).toBe(17000000);

    const devProfile = normalizeUserProfile('u_dev', {
      displayName: 'Winanda',
      email: 'dev@dompetin.id',
      authProvider: 'password',
      role: 'developer',
      birthDate: '1998-05-14',
    });
    expect(devProfile.role).toBe('developer');
    expect(devProfile.birthDate).toBe('1998-05-14');

    const regularProfile = normalizeUserProfile('u_reg', {
      displayName: 'Nadia',
      email: 'nadia@dompetin.id',
      authProvider: 'google.com',
      role: 'admin',
      birthDate: '2025-02-29',
    });
    expect(regularProfile.role).toBeNull();
    expect(regularProfile.birthDate).toBeNull();

    const holidayCfg = normalizeSeasonalHolidayConfig({
      idulfitriByYear: {
        '2028': ['2028-02-26', '2028-02-27', 'invalid'],
        badYear: ['2028-02-26'],
      },
    });
    expect(holidayCfg.idulfitriByYear).toEqual({
      '2028': ['2028-02-26', '2028-02-27'],
    });
  });
});

describe('sanitizeSpreadsheetText proteksi Formula Injection ekspor Excel', () => {
  it('menambahkan prefiks tanda kutip tunggal pada karakter pemicu formula (=, +, -, @, Tab, CR)', () => {
    expect(sanitizeSpreadsheetText('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetText('+123456')).toBe("'+123456");
    expect(sanitizeSpreadsheetText('-50000')).toBe("'-50000");
    expect(sanitizeSpreadsheetText('@SUM(1,1)')).toBe("'@SUM(1,1)");
    expect(sanitizeSpreadsheetText('  =HYPERLINK("https://example.com")')).toBe(
      "'  =HYPERLINK(\"https://example.com\")"
    );
    expect(sanitizeSpreadsheetText('\t=1+1')).toBe("'\t=1+1");
    expect(sanitizeSpreadsheetText('\r@A1')).toBe("'\r@A1");
  });

  it('mempertahankan teks catatan keuangan normal tanpa perubahan', () => {
    expect(sanitizeSpreadsheetText('Makan siang nasi padang')).toBe(
      'Makan siang nasi padang'
    );
    expect(sanitizeSpreadsheetText('Aktif • @MASK_QA01')).toBe(
      'Aktif • @MASK_QA01'
    );
    expect(sanitizeSpreadsheetText('Bank BCA -> GoPay')).toBe(
      'Bank BCA -> GoPay'
    );
    expect(sanitizeSpreadsheetText('')).toBe('');
  });
});

describe('reconcileBudgetWithTransactions sinkronisasi real-time anggaran', () => {
  it('menghitung ulang totalSpent, totalIncome, dan spent tiap kategori sesuai transaksi aktual', () => {
    const base = createEmptyBudget('2026-12');
    // Simulasi data budgets lama di Firestore yang sempat tidak sinkron
    base.totalSpent = 56000;
    base.categories.Makanan = { limit: 2000000, spent: 2000 };
    base.categories.Belanja = { limit: 1000000, spent: 27000 };
    base.categories.Tagihan = { limit: 900000, spent: 27000 };

    const txs: Transaction[] = [
      {
        id: 't1',
        type: 'expense',
        amount: 2000,
        walletId: 'cash',
        targetWalletId: null,
        category: 'Makanan',
        occurredAt: new Date('2026-12-23T10:00:00'),
        monthKey: '2026-12',
        createdAt: new Date('2026-12-23T10:00:00'),
      },
      {
        id: 't2',
        type: 'expense',
        amount: 27000,
        walletId: 'cash',
        targetWalletId: null,
        category: 'Belanja',
        occurredAt: new Date('2026-12-23T11:00:00'),
        monthKey: '2026-12',
        createdAt: new Date('2026-12-23T11:00:00'),
      },
      {
        id: 't3',
        type: 'income',
        amount: 500000,
        walletId: 'bca',
        targetWalletId: null,
        category: 'Gaji',
        occurredAt: new Date('2026-12-20T09:00:00'),
        monthKey: '2026-12',
        createdAt: new Date('2026-12-20T09:00:00'),
      },
      {
        id: 't4',
        type: 'transfer',
        amount: 100000,
        walletId: 'bca',
        targetWalletId: 'cash',
        category: 'Pindah Saldo',
        occurredAt: new Date('2026-12-21T09:00:00'),
        monthKey: '2026-12',
        createdAt: new Date('2026-12-21T09:00:00'),
      },
      {
        id: 't5',
        type: 'expense',
        amount: 99000,
        walletId: 'cash',
        targetWalletId: null,
        category: 'Tagihan',
        occurredAt: new Date('2026-11-25T09:00:00'),
        monthKey: '2026-11',
        createdAt: new Date('2026-11-25T09:00:00'),
      },
    ];

    expect(hasBudgetSpentMismatch(base, reconcileBudgetWithTransactions(base, txs))).toBe(
      true
    );

    const reconciled = reconcileBudgetWithTransactions(base, txs);
    expect(reconciled.totalSpent).toBe(29000);
    expect(reconciled.totalIncome).toBe(500000);
    expect(reconciled.categories.Makanan).toEqual({ limit: 2000000, spent: 2000 });
    expect(reconciled.categories.Belanja).toEqual({ limit: 1000000, spent: 27000 });
    expect(reconciled.categories.Tagihan).toEqual({ limit: 900000, spent: 0 });
    expect(hasBudgetSpentMismatch(reconciled, reconciled)).toBe(false);
  });
});

describe('v1.4.0 filter rentang tanggal lintas bulan & avatar Google HD', () => {
  it('menghitung daftar monthKey dan memfilter transaksi pada rentang kustom lintas bulan', () => {
    expect(getMonthKeysInRange('2026-11-15', '2027-01-05')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
    ]);

    const ref = new Date(2026, 11, 28, 12, 0); // 28 Des 2026
    expect(getPresetDateRange('7d', ref)).toEqual({
      startDate: '2026-12-22',
      endDate: '2026-12-28',
    });
    expect(getPresetDateRange('cross', ref)).toEqual({
      startDate: '2026-11-01',
      endDate: '2026-12-28',
    });
    expect(
      formatPeriodLabel(
        { kind: 'range', startDate: '2026-11-01', endDate: '2026-12-28' },
        { includeSameYear: false }
      )
    ).toBe('1 Nov – 28 Des');
    expect(
      formatPeriodLabel(
        { kind: 'range', startDate: '2026-11-01', endDate: '2026-12-28' },
        { includeSameYear: true }
      )
    ).toBe('1 Nov 2026 – 28 Des 2026');

    const txNov: Transaction = {
      id: 'tx_nov',
      type: 'expense',
      amount: 50000,
      walletId: 'bca',
      targetWalletId: null,
      category: 'Makanan',
      occurredAt: new Date(2026, 10, 15, 10, 0),
      monthKey: '2026-11',
      createdAt: new Date(2026, 10, 15, 10, 0),
    };
    const txOct: Transaction = {
      ...txNov,
      id: 'tx_oct',
      occurredAt: new Date(2026, 9, 25, 10, 0),
      monthKey: '2026-10',
    };
    const range = {
      kind: 'range' as const,
      startDate: '2026-11-01',
      endDate: '2026-12-28',
    };
    expect(isTransactionInPeriod(txNov, range)).toBe(true);
    expect(isTransactionInPeriod(txOct, range)).toBe(false);
  });

  it('meningkatkan resolusi URL foto profil Google ke =s512-c dan menormalkan photoURL profil', () => {
    expect(
      toHdAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocL=s96-c')
    ).toBe('https://lh3.googleusercontent.com/a/ACg8ocL=s512-c');
    expect(toHdAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocL')).toBe(
      'https://lh3.googleusercontent.com/a/ACg8ocL=s512-c'
    );
    expect(toHdAvatarUrl(null)).toBe('');

    const normalized = normalizeUserProfile('u1', {
      displayName: 'Raka Pratama',
      email: 'raka@dompetin.test',
      authProvider: 'google.com',
      photoURL: 'https://lh3.googleusercontent.com/a/ACg8ocL=s96-c',
      createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    expect(normalized.photoURL).toBe(
      'https://lh3.googleusercontent.com/a/ACg8ocL=s96-c'
    );
  });
});
