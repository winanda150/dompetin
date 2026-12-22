// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { toLocalMonthKey } from '../utils/dateGrouping';
import {
  createEmptyBudget,
  isExpenseCategory,
  type Budget,
  type CreateGoalInput,
  type CreateTransactionInput,
  type CreateWalletInput,
  type ExpenseCategory,
  type GoalDepositInput,
  type SavingGoal,
  type Transaction,
  type TransferBalanceInput,
  type UserProfile,
  type Wallet,
} from '../types/finance';

// Mock in-memory lokal khusus untuk suite integration test ini
const testStore = {
  user: null as UserProfile | null,
  wallets: [] as Wallet[],
  transactions: [] as Transaction[],
  budgets: {} as Record<string, Budget>,
  savingGoals: [] as SavingGoal[],
  listeners: new Set<() => void>(),
};

function notifyTestStore() {
  for (const listener of testStore.listeners) {
    listener();
  }
}

function seedPopulatedTestStore() {
  const now = new Date();
  const monthKey = toLocalMonthKey(now);
  testStore.user = {
    uid: 'test-user',
    displayName: 'Raka Pratama',
    email: 'raka@dompetin.test',
    currency: 'IDR',
    authProvider: 'password',
    createdAt: now,
  };
  testStore.wallets = [
    {
      id: 'bca_01',
      name: 'Bank BCA',
      type: 'bank',
      accountMask: '•••• 4821',
      balance: 12800000,
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'gopay_01',
      name: 'GoPay',
      type: 'ewallet',
      accountMask: '0812-••••-9012',
      balance: 2450000,
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'ovo_01',
      name: 'OVO',
      type: 'ewallet',
      accountMask: '0812-••••-4410',
      balance: 1950000,
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'cash_01',
      name: 'Uang Tunai',
      type: 'cash',
      accountMask: 'Dompet Fisik',
      balance: 1250000,
      isActive: true,
      updatedAt: now,
    },
  ];
  testStore.transactions = Array.from({ length: 12 }, (_, idx) => {
    const dt = new Date(now.getTime() - idx * 3600 * 1000);
    return {
      id: `tx_${idx + 1}`,
      type: 'expense' as const,
      amount: 25000,
      walletId: 'gopay_01',
      targetWalletId: null,
      category: 'Makanan',
      note: `Transaksi contoh ${idx + 1}`,
      occurredAt: dt,
      monthKey,
      createdAt: dt,
    };
  });
  const baseBudget = createEmptyBudget(monthKey);
  baseBudget.totalLimit = 5000000;
  baseBudget.totalSpent = 3150000;
  baseBudget.totalIncome = 9850000;
  baseBudget.categories.Belanja = { limit: 1000000, spent: 910000 };
  testStore.budgets = { [monthKey]: baseBudget };
  testStore.savingGoals = [
    {
      id: 'goal_darurat',
      title: 'Dana Darurat',
      targetAmount: 25000000,
      currentAmount: 17000000,
      deadlineLabel: 'Maret 2027',
      icon: 'shield',
      updatedAt: now,
    },
  ];
}

function seedEmptyTestStore() {
  const now = new Date();
  const monthKey = toLocalMonthKey(now);
  testStore.user = {
    uid: 'empty-user',
    displayName: 'Nadia Putri',
    email: 'nadia@dompetin.test',
    currency: 'IDR',
    authProvider: 'password',
    createdAt: now,
  };
  testStore.wallets = [];
  testStore.transactions = [];
  testStore.budgets = { [monthKey]: createEmptyBudget(monthKey) };
  testStore.savingGoals = [];
}

vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    user: testStore.user,
    loading: false,
    isFirebaseReady: true,
    signInEmail: vi.fn(),
    signUpEmail: vi.fn(),
    signInGoogle: vi.fn(),
    resetPassword: vi.fn(),
    signOutUser: vi.fn(),
  }),
}));

vi.mock('../services/walletService', () => ({
  subscribeWallets: (
    _uid: string,
    onNext: (wallets: Wallet[]) => void
  ) => {
    const emit = () => onNext([...testStore.wallets]);
    emit();
    testStore.listeners.add(emit);
    return () => testStore.listeners.delete(emit);
  },
  createWallet: async (_uid: string, input: CreateWalletInput) => {
    const id = `wallet_${testStore.wallets.length + 1}`;
    testStore.wallets.push({
      id,
      name: input.name.trim(),
      type: input.type,
      accountMask: input.accountMask,
      balance: input.initialBalance,
      isActive: true,
      updatedAt: new Date(),
    });
    notifyTestStore();
    return id;
  },
  removeWallet: async (_uid: string, walletId: string) => {
    testStore.wallets = testStore.wallets.filter((w) => w.id !== walletId);
    notifyTestStore();
  },
  transferWalletBalance: async (_uid: string, input: TransferBalanceInput) => {
    const from = testStore.wallets.find((w) => w.id === input.fromWalletId);
    const to = testStore.wallets.find((w) => w.id === input.toWalletId);
    if (from && to) {
      from.balance -= input.amount;
      to.balance += input.amount;
      notifyTestStore();
    }
  },
}));

vi.mock('../services/transactionService', () => ({
  TRANSACTIONS_PAGE_SIZE: 10,
  subscribeRecentTransactions: (
    _uid: string,
    maxItems: number,
    onNext: (items: Transaction[]) => void
  ) => {
    const emit = () => onNext(testStore.transactions.slice(0, maxItems));
    emit();
    testStore.listeners.add(emit);
    return () => testStore.listeners.delete(emit);
  },
  subscribeFirstTransactionsPage: (
    _uid: string,
    monthKey: string,
    onNext: (res: { items: Transaction[]; hasMore: boolean; cursor: number | null }) => void
  ) => {
    const emit = () => {
      const list = testStore.transactions.filter((t) => t.monthKey === monthKey);
      onNext({
        items: list.slice(0, 10),
        hasMore: list.length > 10,
        cursor: list.length > 10 ? 10 : null,
      });
    };
    emit();
    testStore.listeners.add(emit);
    return () => testStore.listeners.delete(emit);
  },
  fetchNextTransactionsPage: async (_uid: string, monthKey: string) => {
    const list = testStore.transactions.filter((t) => t.monthKey === monthKey);
    return {
      items: list.slice(10, 20),
      hasMore: false,
      cursor: null,
    };
  },
  subscribeWalletMutations: (
    _uid: string,
    walletId: string,
    onNext: (items: Transaction[]) => void
  ) => {
    const emit = () =>
      onNext(
        testStore.transactions.filter(
          (t) => t.walletId === walletId || t.targetWalletId === walletId
        )
      );
    emit();
    testStore.listeners.add(emit);
    return () => testStore.listeners.delete(emit);
  },
  recordTransaction: async (_uid: string, input: CreateTransactionInput) => {
    const id = `tx_${testStore.transactions.length + 1}`;
    const monthKey = toLocalMonthKey(input.occurredAt);
    const wallet = testStore.wallets.find((w) => w.id === input.walletId);
    if (wallet) {
      wallet.balance += input.type === 'expense' ? -input.amount : input.amount;
    }
    const budget = testStore.budgets[monthKey] || createEmptyBudget(monthKey);
    if (input.type === 'expense') {
      budget.totalSpent += input.amount;
      const cat = isExpenseCategory(input.category) ? input.category : 'Lainnya';
      budget.categories[cat].spent += input.amount;
    } else {
      budget.totalIncome += input.amount;
    }
    testStore.budgets[monthKey] = budget;
    testStore.transactions.unshift({
      id,
      type: input.type,
      amount: input.amount,
      walletId: input.walletId,
      targetWalletId: null,
      category: input.category,
      note: input.note,
      occurredAt: input.occurredAt,
      monthKey,
      createdAt: new Date(),
    });
    notifyTestStore();
    return id;
  },
  editTransaction: vi.fn(),
  removeTransaction: vi.fn(),
}));

vi.mock('../services/budgetService', () => ({
  subscribeMonthlyBudget: (
    _uid: string,
    monthKey: string,
    onNext: (budget: Budget) => void
  ) => {
    const emit = () =>
      onNext({ ...(testStore.budgets[monthKey] || createEmptyBudget(monthKey)) });
    emit();
    testStore.listeners.add(emit);
    return () => testStore.listeners.delete(emit);
  },
  saveMonthlyBudgetLimits: async (
    _uid: string,
    monthKey: string,
    limits: Partial<Record<ExpenseCategory, number | null>>
  ) => {
    const budget = testStore.budgets[monthKey] || createEmptyBudget(monthKey);
    for (const [k, v] of Object.entries(limits)) {
      if (isExpenseCategory(k) && v !== undefined) {
        budget.categories[k].limit = v;
      }
    }
    notifyTestStore();
  },
}));

vi.mock('../services/goalService', () => ({
  subscribeSavingGoals: (
    _uid: string,
    onNext: (goals: SavingGoal[]) => void
  ) => {
    const emit = () => onNext([...testStore.savingGoals]);
    emit();
    testStore.listeners.add(emit);
    return () => testStore.listeners.delete(emit);
  },
  createSavingGoal: async (_uid: string, input: CreateGoalInput) => {
    const id = `goal_${testStore.savingGoals.length + 1}`;
    testStore.savingGoals.push({
      id,
      title: input.title.trim(),
      targetAmount: input.targetAmount,
      currentAmount: 0,
      deadlineLabel: input.deadlineLabel,
      icon: input.icon || 'savings',
      updatedAt: new Date(),
    });
    notifyTestStore();
    return id;
  },
  depositToSavingGoal: async (_uid: string, input: GoalDepositInput) => {
    const wallet = testStore.wallets.find((w) => w.id === input.walletId);
    const goal = testStore.savingGoals.find((g) => g.id === input.goalId);
    if (wallet && goal) {
      wallet.balance -= input.amount;
      goal.currentAmount += input.amount;
      notifyTestStore();
    }
  },
}));

import App from '../App';

beforeAll(() => {
  window.scrollTo = vi.fn();
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModalPolyfill() {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function closePolyfill() {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

beforeEach(() => {
  testStore.user = null;
  testStore.wallets = [];
  testStore.transactions = [];
  testStore.budgets = {};
  testStore.savingGoals = [];
  testStore.listeners.clear();
  window.history.pushState({}, '', '/');
});

afterEach(() => {
  cleanup();
  window.history.pushState({}, '', '/');
});

describe('Alur interaktif 7 halaman utama Dompetin di root /', () => {
  it('menampilkan halaman Masuk & Daftar langsung di / serta alur Lupa kata sandi', async () => {
    render(<App />);

    expect(window.location.pathname).toBe('/');
    expect(
      await screen.findByRole('heading', {
        name: /Keuangan rapi,\s*pikiran tenang\./i,
      })
    ).toBeTruthy();

    expect(
      screen.getAllByText('Sinkronisasi real-time aman dengan Firebase').length
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Lupa kata sandi\?/i }));
    expect(
      screen.getByRole('heading', { name: /Lupa kata sandi/i })
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Kembali ke Masuk/i }));

    fireEvent.click(screen.getByRole('button', { name: /Tampilkan kata sandi/i }));
    expect(
      screen.getByRole('button', { name: /Sembunyikan kata sandi/i })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Daftar' }));
    expect(
      screen.getByRole('heading', { name: /Daftar akun Dompetin/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Tampilkan kata sandi/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Buat akun Dompetin/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('checkbox', {
        name: /Saya menyetujui Syarat & Ketentuan dan Kebijakan Privasi/i,
      })
    ).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('menangani kondisi Dompet Kosong (0 Dompet, Pindah saldo nonaktif, Tambah dompet pertama)', async () => {
    seedEmptyTestStore();
    render(<App />);

    const walletBtns = await screen.findAllByRole('button', {
      name: /^Dompet$/i,
    });
    fireEvent.click(walletBtns[0]);
    expect(window.location.pathname).toBe('/');

    expect(
      await screen.findByRole('heading', {
        name: /Belum ada dompet tercatat/i,
      })
    ).toBeTruthy();

    const transferBtn = screen.getAllByRole('button', {
      name: /Pindah saldo/i,
    })[0];
    expect((transferBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: /Tambah dompet pertama/i })
    );
    fireEvent.change(screen.getByLabelText(/Nama Dompet/i), {
      target: { value: 'Bank BCA Utama' },
    });
    fireEvent.change(screen.getByLabelText(/Saldo awal/i), {
      target: { value: '5000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Simpan dompet/i }));

    expect(
      (await screen.findAllByText('Bank BCA Utama')).length
    ).toBeGreaterThan(0);
    expect(window.location.pathname).toBe('/');
  });

  it('menjalankan alur 7 halaman SPA di / tanpa mengubah URL path', async () => {
    seedPopulatedTestStore();
    render(<App />);

    // 1. Beranda
    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();
    expect(screen.getByText('4 Dompet Aktif')).toBeTruthy();

    // Verifikasi fitur sembunyikan saldo menyamarkan semua nominal (termasuk dompet, pemasukan, target)
    fireEvent.click(
      screen.getByRole('button', { name: /Sembunyikan nominal saldo/i })
    );
    expect(screen.queryByText('Rp 18.450.000')).toBeNull();
    expect(screen.queryByText('Rp 12.800.000')).toBeNull();
    expect(screen.queryByText('+Rp 9.850.000')).toBeNull();
    expect(screen.queryByText('Rp 17.000.000')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Tampilkan nominal saldo/i })
    );
    expect(screen.getByText('Rp 18.450.000')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /\+ Tambah tabungan/i })
    );
    fireEvent.click(screen.getByRole('button', { name: '+100rb' }));
    fireEvent.click(screen.getByRole('button', { name: /Simpan setoran/i }));
    expect(await screen.findByText('Rp 18.350.000')).toBeTruthy();

    // 2. Catat Transaksi
    const catatBtns = screen.getAllByRole('button', {
      name: /Catat transaksi/i,
    });
    fireEvent.click(catatBtns[0]);
    expect(window.location.pathname).toBe('/');
    expect(
      await screen.findByRole('heading', { name: 'Catat transaksi' })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Simpan transaksi/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/lebih dari Rp 0/i);

    fireEvent.click(screen.getByRole('button', { name: '+25rb' }));
    fireEvent.click(screen.getByRole('button', { name: '+10rb' }));
    fireEvent.change(screen.getByLabelText(/Catatan \(opsional\)/i), {
      target: { value: 'Nasi ayam bakar kampus' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Simpan transaksi/i }));

    expect(await screen.findByText('Rp 18.315.000')).toBeTruthy();
    expect(
      screen.getAllByText('Nasi ayam bakar kampus').length
    ).toBeGreaterThan(0);

    // 3. Riwayat Transaksi + Muat lebih banyak
    const riwayatBtns = screen.getAllByRole('button', {
      name: /^Transaksi$/i,
    });
    fireEvent.click(riwayatBtns[0]);
    expect(
      await screen.findByRole('heading', { name: 'Riwayat Transaksi' })
    ).toBeTruthy();

    const loadMoreBtn = await screen.findByRole('button', {
      name: /Muat lebih banyak/i,
    });
    fireEvent.click(loadMoreBtn);
    expect(
      (await screen.findAllByText('Transaksi contoh 11')).length
    ).toBeGreaterThan(0);

    // Simulasi pembaruan real-time snapshot: halaman ke-2 tidak boleh hilang/reset
    act(() => {
      notifyTestStore();
    });
    expect(screen.getAllByText('Transaksi contoh 11').length).toBeGreaterThan(0);
    expect(
      screen.getByLabelText(/Pilih bulan transaksi/i)
    ).toBeTruthy();

    const searchInput = screen.getByPlaceholderText(
      /Cari catatan, kategori, atau dompet/i
    );
    fireEvent.change(searchInput, { target: { value: 'Nasi ayam bakar' } });
    expect(
      screen.getAllByText('Nasi ayam bakar kampus').length
    ).toBeGreaterThan(0);

    // 4. Laporan & Anggaran
    const anggaranBtns = screen.getAllByRole('button', {
      name: /^Anggaran$/i,
    });
    fireEvent.click(anggaranBtns[0]);
    expect(
      await screen.findByRole('heading', { name: /Laporan & Anggaran/i })
    ).toBeTruthy();
    expect(await screen.findByText('91%')).toBeTruthy();
    expect(screen.getByText(/Mendekati batas/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Atur anggaran/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Atur Batas Anggaran')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }));

    // 5. Dompet & Rekening
    const dompetBtns = screen.getAllByRole('button', {
      name: /^Dompet$/i,
    });
    fireEvent.click(dompetBtns[0]);
    expect(
      await screen.findByRole('heading', { name: /Dompet & Rekening/i })
    ).toBeTruthy();

    fireEvent.click(
      screen.getAllByRole('button', { name: /Pindah saldo/i })[0]
    );
    const transferDialog = await screen.findByRole('dialog');
    fireEvent.change(within(transferDialog).getByLabelText(/Nominal/i), {
      target: { value: '100000' },
    });
    fireEvent.click(
      within(transferDialog).getByRole('button', { name: /Pindahkan saldo/i })
    );

    const mutasiButtons = await screen.findAllByRole('button', {
      name: /Lihat mutasi/i,
    });
    fireEvent.click(mutasiButtons[0]);
    const mutasiDialog = await screen.findByRole('dialog');
    expect(
      within(mutasiDialog).getByText(/Lihat semua di Riwayat Transaksi/i)
    ).toBeTruthy();
    fireEvent.click(within(mutasiDialog).getByRole('button', { name: 'Tutup' }));

    // 6. Target Tabungan
    const tabunganBtn = screen.getByRole('button', { name: /Target Tabungan/i });
    fireEvent.click(tabunganBtn);
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Target Tabungan' },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Buat target baru/i }));
    fireEvent.change(screen.getByLabelText(/Nama target/i), {
      target: { value: 'Kursus Bahasa Inggris' },
    });
    fireEvent.change(screen.getByLabelText(/Target nominal/i), {
      target: { value: '3500000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Simpan target/i }));
    expect(await screen.findByText('Kursus Bahasa Inggris')).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });
});
