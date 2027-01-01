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

beforeAll(async () => {
  await import('../components/AuthenticatedWorkspace');
  window.scrollTo = vi.fn();
  if (
    typeof window.localStorage?.getItem !== 'function' ||
    typeof window.localStorage?.clear !== 'function'
  ) {
    const store = new Map<string, string>();
    const memoryStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      removeItem: (key: string) => {
        store.delete(key);
      },
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
    };
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: memoryStorage,
      configurable: true,
    });
  }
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
  window.localStorage.clear();
  document.documentElement.classList.remove('dark');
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
      screen.getByRole('button', { name: /Pilih periode/i })
    ).toBeTruthy();

    // Filter Transfer menampilkan pindah saldo dengan tanda panah (→) dan lencana Pindah Saldo
    const transferChip = screen.getByRole('button', { name: /^Transfer$/i });
    fireEvent.click(transferChip);
    fireEvent.click(screen.getByRole('button', { name: /^Semua$/i }));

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
    expect(screen.getAllByText('v1.4.0').length).toBeGreaterThan(0);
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

    // Akun Email & Sandi: modal Atur Ulang Kata Sandi 2 langkah & lencana Email & Sandi
    expect(
      screen.getAllByText(/Email & Sandi/i).length
    ).toBeGreaterThan(0);
    const resetRowBtns = screen.getAllByRole('button', {
      name: /Atur Ulang Kata Sandi/i,
    });
    fireEvent.click(resetRowBtns[resetRowBtns.length - 1]);
    const resetDialog = await screen.findByRole('dialog');
    fireEvent.click(within(resetDialog).getByRole('button', { name: /Kirim Tautan/i }));
    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalledWith('raka@dompetin.test');
    });
    expect(await screen.findByText(/Tautan Reset Terkirim/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Selesai$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    // Ubah nama tampilan & tanggal lahir melalui modal Edit Profil (Informasi Profil)
    fireEvent.click(
      screen.getByRole('button', { name: /Informasi Profil/i })
    );
    const editDialog = await screen.findByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText(/Nama lengkap/i), {
      target: { value: 'Raka Wijaya' },
    });
    fireEvent.change(within(editDialog).getByLabelText(/Tanggal lahir/i), {
      target: { value: '1998-05-14' },
    });
    fireEvent.click(
      within(editDialog).getByRole('button', { name: /^Simpan$/i })
    );
    expect(
      (await screen.findAllByText('Raka Wijaya')).length
    ).toBeGreaterThan(0);
    expect(mockUpdateProfileInfo).toHaveBeenCalledWith({
      displayName: 'Raka Wijaya',
      birthDate: '1998-05-14',
    });

    // Pratinjau Avatar interaktif saat avatar diklik
    const avatarPreviewBtns = screen.getAllByRole('button', {
      name: /Lihat pratinjau profil/i,
    });
    fireEvent.click(avatarPreviewBtns[0]);
    const previewDialog = await screen.findByRole('dialog');
    expect(within(previewDialog).getByText('Foto Profil Akun')).toBeTruthy();
    fireEvent.click(within(previewDialog).getByRole('button', { name: /^Tutup$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    // Tema Tampilan: aktifkan Mode Gelap & pastikan MasukDaftar tetap Mode Terang saat logout
    const themeBtns = screen.getAllByRole('button', {
      name: /Tema Tampilan/i,
    });
    fireEvent.click(themeBtns[themeBtns.length - 1]);
    const themeDialog = await screen.findByRole('dialog');
    fireEvent.click(within(themeDialog).getByRole('button', { name: /Mode Gelap/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('dompetin_theme_mode')).toBe('dark');

    // Keluar dari akun membuka dialog konfirmasi sebelum memanggil signOutUser
    const logoutBtns = screen.getAllByRole('button', {
      name: /Keluar dari akun/i,
    });
    fireEvent.click(logoutBtns[logoutBtns.length - 1]);
    const logoutDialog = await screen.findByRole('dialog');
    expect(within(logoutDialog).getByText(/Keluar dari akun\?/i)).toBeTruthy();
    fireEvent.click(within(logoutDialog).getByRole('button', { name: /^Keluar$/i }));
    expect(mockSignOutUser).toHaveBeenCalledTimes(1);

    // Simulasikan pengguna masuk dengan Google & role developer: reset kata sandi disembunyikan & lencana Developer tampil
    testStore.user = {
      ...testStore.user!,
      authProvider: 'google.com',
      role: 'developer',
      photoURL: 'https://lh3.googleusercontent.com/a/avatar-test=s96-c',
    };
    rerender(<App />);
    expect(
      screen.getAllByText('Google').length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: /Atur Ulang Kata Sandi/i })
    ).toBeNull();
    expect(
      screen.getAllByText(/Keamanan Dikelola oleh Google/i).length
    ).toBeGreaterThan(0);

    // Saat logout (user = null), AuthGate wajib mengembalikan Mode Terang walau preferensi dark tersimpan
    testStore.user = null;
    rerender(<App />);
    expect(
      await screen.findByRole('heading', {
        name: /Keuangan rapi,\s*pikiran tenang\./i,
      })
    ).toBeTruthy();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('dompetin_theme_mode')).toBe('dark');
  });

  it('mendukung filter Transfer & rentang tanggal lintas bulan pada Riwayat Transaksi dan Laporan & Anggaran', async () => {
    seedPopulatedTestStore();
    const now = new Date();
    const currentMonthKey = toLocalMonthKey(now);
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 15, 10, 0);
    const prevMonthKey = toLocalMonthKey(prevMonthDate);

    testStore.transactions.unshift({
      id: 'tx_transfer_1',
      type: 'transfer',
      amount: 500000,
      walletId: 'bca_01',
      targetWalletId: 'gopay_01',
      category: 'Pindah Saldo',
      note: 'Top up operasional',
      occurredAt: new Date(now.getTime() + 1000),
      monthKey: currentMonthKey,
      createdAt: new Date(now.getTime() + 1000),
    });
    testStore.transactions.push({
      id: 'tx_prev_month_1',
      type: 'expense',
      amount: 250000,
      walletId: 'bca_01',
      targetWalletId: null,
      category: 'Tagihan',
      note: 'Internet bulan lalu',
      occurredAt: prevMonthDate,
      monthKey: prevMonthKey,
      createdAt: prevMonthDate,
    });

    render(<App />);
    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();

    // Buka Riwayat Transaksi
    fireEvent.click(screen.getAllByRole('button', { name: /^Transaksi$/i })[0]);
    expect(
      await screen.findByRole('heading', { name: 'Riwayat Transaksi' })
    ).toBeTruthy();

    // Filter khusus Transfer menampilkan arah → & lencana Pindah Saldo
    fireEvent.click(screen.getByRole('button', { name: /^Transfer$/i }));
    expect(
      (await screen.findAllByText('Top up operasional')).length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bank BCA → GoPay/).length).toBeGreaterThan(0);

    // Buka pemilih periode Rentang Kustom lintas bulan -> menampilkan transaksi bulan sebelumnya
    fireEvent.click(screen.getByRole('button', { name: /^Semua$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pilih periode/i }));
    const periodDialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(periodDialog).getByRole('button', { name: /Rentang Kustom/i })
    );
    fireEvent.click(
      within(periodDialog).getByRole('button', { name: /Terapkan periode/i })
    );
    expect(
      (await screen.findAllByText('Internet bulan lalu')).length
    ).toBeGreaterThan(0);
  });

  it('membuka halaman Dompet & Rekening tanpa langsung menyorot atau memilih kotak dompet, baik langsung maupun dari Beranda', async () => {
    seedPopulatedTestStore();
    render(<App />);

    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();

    // Klik kartu GoPay di bagian Rekening & E-Wallet pada Beranda
    const dompetSection = screen.getByRole('region', {
      name: 'Dompet dan Rekening',
    });
    const gopayCardBtn = within(dompetSection).getByRole('button', {
      name: /GoPay/i,
    });
    fireEvent.click(gopayCardBtn);

    expect(
      await screen.findByRole(
        'heading',
        { name: /Dompet & Rekening/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    // Di daftar pilih desktop master-detail, tidak ada kotak dompet yang langsung fokus/aktif
    const masterDetailList = await screen.findByRole(
      'region',
      { name: 'Daftar dan Mutasi Dompet' },
      { timeout: 3000 }
    );
    expect(
      within(masterDetailList)
        .getByRole('button', { name: /Bank BCA/i })
        .getAttribute('aria-pressed')
    ).toBe('false');
    expect(
      within(masterDetailList)
        .getByRole('button', { name: /GoPay/i })
        .getAttribute('aria-pressed')
    ).toBe('false');
    expect(screen.getByText('Belum ada dompet yang dipilih')).toBeTruthy();

    // Klik Bank BCA memindahkan fokus pilihan ke Bank BCA, dan klik lagi melepas fokus
    const bcaMasterBtn = within(masterDetailList).getByRole('button', {
      name: /Bank BCA/i,
    });
    fireEvent.click(bcaMasterBtn);
    expect(bcaMasterBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(bcaMasterBtn);
    expect(bcaMasterBtn.getAttribute('aria-pressed')).toBe('false');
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

  it('memfilter transaksi Transfer dan pencarian di RiwayatTransaksi dari seluruh transaksi bulan tanpa harus memuat halaman berikutnya dulu', async () => {
    seedPopulatedTestStore();
    const now = new Date();
    const monthKey = toLocalMonthKey(now);
    const olderTs = new Date(now.getFullYear(), now.getMonth(), 1, 0, 15, 0);

    // Transaksi ke-13 (berada di luar halaman pertama yang berisi 10 transaksi terbaru)
    testStore.transactions.push({
      id: 'tx_transfer_page2',
      type: 'transfer',
      amount: 750000,
      walletId: 'bca_01',
      targetWalletId: 'gopay_01',
      category: 'Transfer',
      note: 'Pindah Saldo Darurat',
      occurredAt: olderTs,
      monthKey,
      createdAt: olderTs,
    });

    render(<App />);
    expect(await screen.findByText('Rp 18.450.000')).toBeTruthy();

    const transaksiBtns = screen.getAllByRole('button', { name: /^Transaksi$/i });
    fireEvent.click(transaksiBtns[0]);
    expect(
      await screen.findByRole(
        'heading',
        { name: /Riwayat Transaksi/i },
        { timeout: 3000 }
      )
    ).toBeTruthy();

    // Pada mode Semua (halaman pertama), tombol Muat lebih banyak muncul & transaksi ke-13 belum tampil
    expect(
      await screen.findByRole('button', { name: /Muat lebih banyak/i })
    ).toBeTruthy();
    expect(screen.queryByText('Pindah Saldo Darurat')).toBeNull();

    // Klik chip Transfer: harus memindai seluruh bulan dan langsung menampilkan transaksi ke-13
    const filterGroup = screen.getByRole('group', {
      name: /Filter jenis transaksi/i,
    });
    fireEvent.click(within(filterGroup).getByRole('button', { name: /^Transfer$/i }));

    expect(
      (await screen.findAllByText('Pindah Saldo Darurat')).length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('Pindah Saldo').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Muat lebih banyak/i })).toBeNull();

    // Kembali ke Semua -> kembali ke tampilan paginasi dengan Muat lebih banyak
    fireEvent.click(within(filterGroup).getByRole('button', { name: /^Semua$/i }));
    expect(
      await screen.findByRole('button', { name: /Muat lebih banyak/i })
    ).toBeTruthy();
  });
});
