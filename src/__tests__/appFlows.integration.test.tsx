// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  testStore.transactions = [
    ...Array.from({ length: 12 }, (_, idx) => {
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
    }),
    {
      id: 'tx_belanja_1',
      type: 'expense',
      amount: 910000,
      walletId: 'bca_01',
      targetWalletId: null,
      category: 'Belanja',
      note: 'Belanja kebutuhan bulanan',
      occurredAt: new Date(now.getTime() - 13 * 3600 * 1000),
      monthKey,
      createdAt: new Date(now.getTime() - 13 * 3600 * 1000),
    },
    {
      id: 'tx_gaji_1',
      type: 'income',
      amount: 9850000,
      walletId: 'bca_01',
      targetWalletId: null,
      category: 'Gaji',
      note: 'Gaji bulanan',
      occurredAt: new Date(now.getTime() - 14 * 3600 * 1000),
      monthKey,
      createdAt: new Date(now.getTime() - 14 * 3600 * 1000),
    },
  ];
  const baseBudget = createEmptyBudget(monthKey);
  baseBudget.totalLimit = 5000000;
  baseBudget.totalSpent = 1210000;
  baseBudget.totalIncome = 9850000;
  baseBudget.categories.Makanan = { limit: 2000000, spent: 300000 };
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

const mockResetPassword = vi.fn(async () => {});
const mockSignOutUser = vi.fn(async () => {});
const mockUpdateDisplayName = vi.fn(async (displayName: string) => {
  const clean = displayName.trim();
  if (testStore.user) {
    testStore.user = { ...testStore.user, displayName: clean };
    notifyTestStore();
  }
  return clean;
});
const mockUpdateProfileInfo = vi.fn(
  async (input: { displayName: string; birthDate?: string | null }) => {
    const clean = input.displayName.trim();
    const nextBirth =
      input.birthDate !== undefined
        ? input.birthDate || null
        : testStore.user?.birthDate ?? null;
    if (testStore.user) {
      testStore.user = {
        ...testStore.user,
        displayName: clean,
        birthDate: nextBirth,
      };
      notifyTestStore();
    }
    return { displayName: clean, birthDate: nextBirth };
  }
);
const mockSyncDisplayNameLocally = vi.fn((displayName: string) => {
  if (testStore.user) {
    testStore.user = { ...testStore.user, displayName };
    notifyTestStore();
  }
});
const mockSyncProfileLocally = vi.fn(
  (patch: { displayName?: string; birthDate?: string | null }) => {
    if (testStore.user) {
      testStore.user = {
        ...testStore.user,
        ...(patch.displayName !== undefined
          ? { displayName: patch.displayName }
          : {}),
        ...(patch.birthDate !== undefined
          ? { birthDate: patch.birthDate }
          : {}),
      };
      notifyTestStore();
    }
  }
);

vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    user: testStore.user,
    loading: false,
    isFirebaseReady: true,
    signInEmail: vi.fn(),
    signUpEmail: vi.fn(),
    signInGoogle: vi.fn(),
    resetPassword: mockResetPassword,
    updateDisplayName: mockUpdateDisplayName,
    updateProfileInfo: mockUpdateProfileInfo,
    syncDisplayNameLocally: mockSyncDisplayNameLocally,
    syncProfileLocally: mockSyncProfileLocally,
    signOutUser: mockSignOutUser,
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
  subscribeTransactionsForMonths: (
    _uid: string,
    monthKeys: string[],
    onNext: (items: Transaction[]) => void
  ) => {
    const monthSet = new Set(monthKeys);
    const emit = () =>
      onNext(testStore.transactions.filter((t) => monthSet.has(t.monthKey)));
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

vi.mock('../services/budgetService', async () => {
  const actual = await vi.importActual<typeof import('../services/budgetService')>(
    '../services/budgetService'
  );
  return {
    reconcileBudgetWithTransactions: actual.reconcileBudgetWithTransactions,
    hasBudgetSpentMismatch: actual.hasBudgetSpentMismatch,
    syncDriftedMonthlyBudgetIfNeeded: vi.fn(
      async (
        _uid: string,
        stored: Budget,
        reconciled: Budget,
        syncedKeys: Set<string>
      ) => {
        if (!actual.hasBudgetSpentMismatch(stored, reconciled)) return;
        syncedKeys.add(reconciled.monthKey);
        testStore.budgets[reconciled.monthKey] = reconciled;
      }
    ),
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
  };
});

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
      screen.getByLabelText(/Tanggal lahir/i)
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

    const walletBtns = await screen.findAllByRole(
      'button',
      { name: /^Dompet$/i },
      { timeout: 4000 }
    );
    fireEvent.click(walletBtns[0]);
    expect(window.location.pathname).toBe('/');

    expect(
      await screen.findByRole(
        'heading',
        { name: /Belum ada dompet tercatat/i },
        { timeout: 4000 }
      )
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

  it(
    'menjalankan alur 8 halaman SPA di / tanpa mengubah URL path',
    async () => {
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
      await screen.findByRole(
        'heading',
        { name: 'Catat transaksi' },
        { timeout: 3000 }
      )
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
      await screen.findByRole(
        'heading',
        { name: 'Riwayat Transaksi' },
        { timeout: 3000 }
      )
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
      await screen.findByRole(
        'heading',
        { name: /Laporan & Anggaran/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();
    expect(await screen.findByText('91%', {}, { timeout: 3000 })).toBeTruthy();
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
      await screen.findByRole(
        'heading',
        { name: /Dompet & Rekening/i },
        { timeout: 3000 }
      )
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
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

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

    // 7. Akun & Pengaturan (via footer profil sidebar Desktop)
    const akunBtn = screen.getByRole('button', {
      name: /Buka halaman Akun & Pengaturan/i,
    });
    fireEvent.click(akunBtn);
    expect(
      await screen.findByRole(
        'heading',
        { name: /Akun & Pengaturan/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();
    expect(screen.getAllByText('v1.3.0').length).toBeGreaterThan(0);
    expect(window.location.pathname).toBe('/');
  },
    15000
  );

  it('mempertahankan status aktif tab navigasi bawah (4 tab: Beranda, Transaksi, Anggaran, Akun) saat membuka sub-halaman', async () => {
    seedPopulatedTestStore();
    render(<App />);

    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();
    const bottomNav = screen.getByRole('navigation', {
      name: 'Navigasi utama bawah',
    });

    // Pastikan tombol Keluar akun tidak lagi berada di header Beranda
    expect(
      screen.queryByRole('button', { name: /Keluar akun/i })
    ).toBeNull();

    // 1. Dari Beranda klik "Lihat semua target" -> tab Beranda tetap aktif di navigasi bawah
    const lihatTargetBtns = screen.getAllByRole('button', {
      name: /Lihat semua target/i,
    });
    fireEvent.click(lihatTargetBtns[0]);
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Target Tabungan' },
        { timeout: 3000 }
      )
    ).toBeTruthy();
    expect(
      within(bottomNav)
        .getByRole('button', { name: 'Beranda' })
        .className
    ).toContain('text-primary');

    // Klik tab Beranda yang sedang aktif saat di Target Tabungan -> tetap di Target Tabungan & scroll ke atas mulus
    const scrollToSpy = vi.spyOn(window, 'scrollTo');
    Object.defineProperty(window, 'scrollY', {
      value: 240,
      configurable: true,
    });
    scrollToSpy.mockClear();

    fireEvent.click(within(bottomNav).getByRole('button', { name: 'Beranda' }));
    expect(
      screen.getByRole('heading', { name: 'Target Tabungan' })
    ).toBeTruthy();
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });

    Object.defineProperty(window, 'scrollY', {
      value: 0,
      configurable: true,
    });
    scrollToSpy.mockRestore();

    // 2. Buka tab Akun di navigasi bawah lalu buka Dompet & Rekening -> tab Akun tetap aktif
    fireEvent.click(within(bottomNav).getByRole('button', { name: 'Akun' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: /Akun & Pengaturan/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    const dompetShortcuts = screen.getAllByRole('button', {
      name: /Dompet & Rekening/i,
    });
    fireEvent.click(dompetShortcuts[0]);
    expect(
      await screen.findByRole(
        'heading',
        { name: /Dompet & Rekening/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kembali' })).toBeTruthy();
    expect(
      within(bottomNav)
        .getByRole('button', { name: 'Akun' })
        .className
    ).toContain('text-primary');
    expect(
      within(bottomNav)
        .getByRole('button', { name: 'Beranda' })
        .className
    ).not.toContain('bg-surface-variant');
  });

  it('mengelola profil, reset kata sandi kondisional (Email vs Google), dan keluar akun di halaman Akun', async () => {
    seedPopulatedTestStore();
    mockResetPassword.mockClear();
    mockSignOutUser.mockClear();

    const { rerender } = render(<App />);
    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Buka halaman Akun & Pengaturan/i })
    );
    expect(
      await screen.findByRole(
        'heading',
        { name: /Akun & Pengaturan/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    // Akun Email & Sandi: tombol kirim tautan reset tersedia & lencana Email & Kata Sandi
    expect(
      screen.getAllByText(/Email & Kata Sandi/i).length
    ).toBeGreaterThan(0);
    const resetBtns = screen.getAllByRole('button', {
      name: /Kirim tautan reset/i,
    });
    fireEvent.click(resetBtns[resetBtns.length - 1]);
    expect(mockResetPassword).toHaveBeenCalledWith('raka@dompetin.test');

    // Ubah nama tampilan & tanggal lahir
    const nameInputs = screen.getAllByLabelText(/Nama lengkap/i);
    fireEvent.change(nameInputs[nameInputs.length - 1], {
      target: { value: 'Raka Wijaya' },
    });
    const birthInputs = screen.getAllByLabelText(/Tanggal lahir/i);
    fireEvent.change(birthInputs[birthInputs.length - 1], {
      target: { value: '1998-05-14' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Simpan perubahan/i })
    );
    expect(
      (await screen.findAllByText('Raka Wijaya')).length
    ).toBeGreaterThan(0);
    expect(mockUpdateProfileInfo).toHaveBeenCalledWith({
      displayName: 'Raka Wijaya',
      birthDate: '1998-05-14',
    });

    // Keluar dari akun terpusat di Akun
    const logoutBtns = screen.getAllByRole('button', {
      name: /Keluar dari akun/i,
    });
    fireEvent.click(logoutBtns[logoutBtns.length - 1]);
    expect(mockSignOutUser).toHaveBeenCalledTimes(1);

    // Simulasikan pengguna masuk dengan Google & role developer: reset kata sandi disembunyikan & lencana Developer tampil
    testStore.user = {
      ...testStore.user!,
      authProvider: 'google.com',
      role: 'developer',
    };
    rerender(<App />);
    expect(
      screen.getAllByText('Google').length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: /Kirim tautan reset/i })
    ).toBeNull();
    expect(
      screen.getByText(/Keamanan Dikelola oleh Google/i)
    ).toBeTruthy();

    // Cek sinkronisasi avatar & lencana Developer pada halaman Akun & sidebar Desktop
    const today = new Date();
    const m = today.getMonth() + 1;
    const d = today.getDate();
    const isHolidayWindow =
      (m === 12 && (d === 24 || d === 25 || d === 31)) ||
      (m === 1 && d === 1) ||
      (m === 8 && d >= 16 && d <= 18);
    if (!isHolidayWindow) {
      expect(screen.getAllByText('Developer').length).toBeGreaterThan(0);
    }
  });

  it('memilih dompet yang diklik dari Beranda saat diarahkan ke halaman Dompet & Rekening', async () => {
    seedPopulatedTestStore();
    render(<App />);

    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();

    // Klik kartu GoPay (bukan urutan pertama) di bagian Rekening & E-Wallet pada Beranda
    const gopayCardBtn = screen.getByRole('button', { name: /GoPay/i });
    fireEvent.click(gopayCardBtn);

    expect(
      await screen.findByRole(
        'heading',
        { name: /Dompet & Rekening/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    // Di daftar pilih desktop master-detail, GoPay langsung aktif (aria-pressed="true"), bukan BCA (urutan pertama)
    const masterDetailList = await screen.findByRole(
      'region',
      { name: 'Daftar dan Mutasi Dompet' },
      { timeout: 3000 }
    );
    expect(
      within(masterDetailList)
        .getByRole('button', { name: /GoPay/i })
        .getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      within(masterDetailList)
        .getByRole('button', { name: /Bank BCA/i })
        .getAttribute('aria-pressed')
    ).toBe('false');

    // Klik Bank BCA tetap bisa memindahkan fokus pilihan ke Bank BCA
    fireEvent.click(
      within(masterDetailList).getByRole('button', { name: /Bank BCA/i })
    );
    expect(
      within(masterDetailList)
        .getByRole('button', { name: /Bank BCA/i })
        .getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('menyamakan Anggaran Per Kategori secara real-time dengan transaksi meski dokumen budgets di Firebase belum sinkron', async () => {
    seedPopulatedTestStore();
    const now = new Date();
    const monthKey = toLocalMonthKey(now);

    // Simulasi transaksi aktual hanya Makanan Rp 2.000 dan Belanja Rp 27.000
    testStore.transactions = [
      {
        id: 'tx_fix_1',
        type: 'expense',
        amount: 2000,
        walletId: 'cash_01',
        targetWalletId: null,
        category: 'Makanan',
        occurredAt: now,
        monthKey,
        createdAt: now,
      },
      {
        id: 'tx_fix_2',
        type: 'expense',
        amount: 27000,
        walletId: 'cash_01',
        targetWalletId: null,
        category: 'Belanja',
        occurredAt: now,
        monthKey,
        createdAt: now,
      },
    ];

    // Namun dokumen budgets lama di Firebase masih menyimpan Tagihan Rp 27.000 & totalSpent Rp 56.000
    const staleBudget = createEmptyBudget(monthKey);
    staleBudget.totalSpent = 56000;
    staleBudget.categories.Makanan = { limit: 2000000, spent: 2000 };
    staleBudget.categories.Belanja = { limit: 1000000, spent: 27000 };
    staleBudget.categories.Tagihan = { limit: 900000, spent: 27000 };
    testStore.budgets = { [monthKey]: staleBudget };

    render(<App />);
    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();

    // Beranda langsung menampilkan total pengeluaran aktual Rp 29.000
    expect(screen.getAllByText(/Rp 29\.000/).length).toBeGreaterThan(0);

    // Buka Laporan & Anggaran
    const anggaranBtns = screen.getAllByRole('button', { name: /^Anggaran$/i });
    fireEvent.click(anggaranBtns[0]);
    expect(
      await screen.findByRole(
        'heading',
        { name: /Laporan & Anggaran/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    const perKategoriSection = await screen.findByRole(
      'region',
      { name: 'Anggaran Per Kategori' },
      { timeout: 3000 }
    );
    const tagihanCard = within(perKategoriSection)
      .getByText('Tagihan')
      .closest('article')!;
    expect(within(tagihanCard).getByText('Rp 0')).toBeTruthy();

    // Simulasi ubah langsung kategori transaksi Belanja -> Tagihan di Firebase Console secara real-time
    act(() => {
      testStore.transactions[1] = {
        ...testStore.transactions[1],
        category: 'Tagihan',
      };
      notifyTestStore();
    });

    expect(await within(tagihanCard).findByText('Rp 27.000')).toBeTruthy();
    const belanjaCard = within(perKategoriSection)
      .getByText('Belanja')
      .closest('article')!;
    expect(within(belanjaCard).getByText('Rp 0')).toBeTruthy();
  });
});
