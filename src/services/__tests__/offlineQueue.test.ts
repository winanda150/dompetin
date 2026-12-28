// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyPendingOpsOverlay,
  clearOfflineQueue,
  enqueueOfflineOp,
  flushOfflineQueue,
  listPendingOfflineOps,
} from '../offlineQueue';
import type { SavingGoal, Wallet } from '../../types/finance';

const mockCreateWallet = vi.fn();
const mockTransferWalletBalance = vi.fn();
const mockRecordTransaction = vi.fn();
const mockEditTransaction = vi.fn();
const mockRemoveTransaction = vi.fn();
const mockSaveMonthlyBudgetLimits = vi.fn();
const mockCreateSavingGoal = vi.fn();
const mockDepositToSavingGoal = vi.fn();
const mockUpdateUserDisplayName = vi.fn();
const mockUpdateUserProfile = vi.fn();

vi.mock('../walletService', () => ({
  createWallet: (...args: unknown[]) => mockCreateWallet(...args),
  removeWallet: vi.fn(),
  transferWalletBalance: (...args: unknown[]) =>
    mockTransferWalletBalance(...args),
}));

vi.mock('../transactionService', () => ({
  recordTransaction: (...args: unknown[]) => mockRecordTransaction(...args),
  editTransaction: (...args: unknown[]) => mockEditTransaction(...args),
  removeTransaction: (...args: unknown[]) => mockRemoveTransaction(...args),
}));

vi.mock('../budgetService', () => ({
  saveMonthlyBudgetLimits: (...args: unknown[]) =>
    mockSaveMonthlyBudgetLimits(...args),
}));

vi.mock('../goalService', () => ({
  createSavingGoal: (...args: unknown[]) => mockCreateSavingGoal(...args),
  depositToSavingGoal: (...args: unknown[]) => mockDepositToSavingGoal(...args),
}));

vi.mock('../authService', () => ({
  updateUserDisplayName: (...args: unknown[]) =>
    mockUpdateUserDisplayName(...args),
  updateUserProfile: (...args: unknown[]) =>
    mockUpdateUserProfile(...args),
}));

describe('offlineQueue & silent Firebase sync', () => {
  const uid = 'offline_test_user';

  beforeEach(async () => {
    await clearOfflineQueue();
    mockCreateWallet.mockReset();
    mockTransferWalletBalance.mockReset();
    mockRecordTransaction.mockReset();
    mockEditTransaction.mockReset();
    mockRemoveTransaction.mockReset();
    mockSaveMonthlyBudgetLimits.mockReset();
    mockCreateSavingGoal.mockReset();
    mockDepositToSavingGoal.mockReset();
    mockUpdateUserDisplayName.mockReset();
    mockUpdateUserProfile.mockReset();
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
    });
  });

  it('menghitung overlay saldo, transaksi, dan target tabungan secara akurat dari antrean offline', async () => {
    const baseWallets: Wallet[] = [
      {
        id: 'bca_1',
        name: 'Bank BCA',
        type: 'bank',
        balance: 1000000,
        isActive: true,
        updatedAt: new Date(),
      },
    ];
    const baseGoals: SavingGoal[] = [
      {
        id: 'goal_1',
        title: 'Dana Darurat',
        targetAmount: 5000000,
        currentAmount: 1000000,
        deadlineLabel: 'Des 2027',
        icon: 'shield',
        updatedAt: new Date(),
      },
    ];

    await enqueueOfflineOp(uid, {
      kind: 'addWallet',
      tempId: 'offline_wallet_1',
      input: {
        name: 'GoPay Cadangan',
        type: 'ewallet',
        initialBalance: 250000,
      },
    });
    await enqueueOfflineOp(uid, {
      kind: 'addTransaction',
      tempId: 'offline_tx_1',
      input: {
        type: 'expense',
        amount: 50000,
        walletId: 'offline_wallet_1',
        category: 'Makanan',
        note: 'Makan siang offline',
        occurredAtIso: new Date('2026-12-24T05:00:00Z').toISOString(),
      },
    });
    await enqueueOfflineOp(uid, {
      kind: 'depositGoal',
      input: {
        goalId: 'goal_1',
        walletId: 'bca_1',
        amount: 200000,
      },
    });

    const ops = await listPendingOfflineOps(uid);
    expect(ops).toHaveLength(3);

    const overlay = applyPendingOpsOverlay(baseWallets, [], baseGoals, ops);
    expect(overlay.wallets.find((w) => w.id === 'offline_wallet_1')?.balance).toBe(
      200000
    );
    expect(overlay.wallets.find((w) => w.id === 'bca_1')?.balance).toBe(800000);
    expect(overlay.transactions).toHaveLength(1);
    expect(overlay.transactions[0].note).toBe('Makan siang offline');
    expect(overlay.savingGoals[0].currentAmount).toBe(1200000);
  });

  it('menyinkronkan antrean ke Firebase dengan pemetaan ID sementara lalu menghapus data lokal setelah tersimpan', async () => {
    mockCreateWallet.mockResolvedValue('real_wallet_99');
    mockRecordTransaction.mockResolvedValue('real_tx_88');
    mockUpdateUserDisplayName.mockResolvedValue('Raka Baru');

    await enqueueOfflineOp(uid, {
      kind: 'addWallet',
      tempId: 'offline_wallet_temp',
      input: {
        name: 'Tunai Harian',
        type: 'cash',
        initialBalance: 150000,
      },
    });
    await enqueueOfflineOp(uid, {
      kind: 'addTransaction',
      tempId: 'offline_tx_temp',
      input: {
        type: 'expense',
        amount: 30000,
        walletId: 'offline_wallet_temp',
        category: 'Transport',
        note: 'Parkir',
        occurredAtIso: new Date('2026-12-24T06:00:00Z').toISOString(),
      },
    });
    await enqueueOfflineOp(uid, {
      kind: 'updateDisplayName',
      displayName: 'Raka Baru',
    });

    const onDisplayNameSynced = vi.fn();
    const syncedCount = await flushOfflineQueue(uid, { onDisplayNameSynced });

    expect(syncedCount).toBe(3);
    expect(mockCreateWallet).toHaveBeenCalledTimes(1);
    expect(mockRecordTransaction).toHaveBeenCalledWith(
      uid,
      expect.objectContaining({
        walletId: 'real_wallet_99',
        amount: 30000,
        category: 'Transport',
        createdAt: expect.any(Date),
      })
    );
    expect(onDisplayNameSynced).toHaveBeenCalledWith('Raka Baru');

    const remaining = await listPendingOfflineOps(uid);
    expect(remaining).toHaveLength(0);
  });

  it('menghitung saldo dompet dengan benar saat edit/hapus transaksi lama via prevSnapshot, transfer, anggaran, dan target baru lalu menghapus lokal setelah sync', async () => {
    const baseWallets: Wallet[] = [
      {
        id: 'bca_1',
        name: 'Bank BCA',
        type: 'bank',
        balance: 2000000,
        isActive: true,
        updatedAt: new Date(),
      },
      {
        id: 'cash_1',
        name: 'Tunai',
        type: 'cash',
        balance: 500000,
        isActive: true,
        updatedAt: new Date(),
      },
    ];

    // Edit transaksi lama yang tidak ada di 12 recentTransactions (Makanan 100rb -> 150rb)
    await enqueueOfflineOp(uid, {
      kind: 'updateTransaction',
      txId: 'old_tx_99',
      input: {
        type: 'expense',
        amount: 150000,
        walletId: 'cash_1',
        category: 'Makanan',
        occurredAtIso: new Date('2026-12-20T05:00:00Z').toISOString(),
      },
      prevSnapshot: {
        type: 'expense',
        amount: 100000,
        walletId: 'cash_1',
        targetWalletId: null,
      },
    });
    // Transfer BCA -> Tunai Rp 300.000
    await enqueueOfflineOp(uid, {
      kind: 'transferFunds',
      tempId: 'offline_trf_1',
      input: {
        fromWalletId: 'bca_1',
        toWalletId: 'cash_1',
        amount: 300000,
        occurredAtIso: new Date('2026-12-24T07:00:00Z').toISOString(),
      },
    });
    // Ubah batas anggaran Makanan jadi Rp 1.500.000
    await enqueueOfflineOp(uid, {
      kind: 'updateCategoryLimits',
      monthKey: '2026-12',
      limits: { Makanan: 1500000 },
    });
    // Buat target baru & setor dari BCA Rp 250.000
    await enqueueOfflineOp(uid, {
      kind: 'addGoal',
      tempId: 'offline_goal_1',
      input: {
        title: 'Laptop Baru',
        targetAmount: 10000000,
        deadlineLabel: 'Agu 2027',
        icon: 'laptop_mac',
      },
    });
    await enqueueOfflineOp(uid, {
      kind: 'depositGoal',
      input: {
        goalId: 'offline_goal_1',
        walletId: 'bca_1',
        amount: 250000,
      },
    });

    const ops = await listPendingOfflineOps(uid);
    const overlay = applyPendingOpsOverlay(baseWallets, [], [], ops);
    expect(overlay.wallets.find((w) => w.id === 'bca_1')?.balance).toBe(1450000);
    expect(overlay.wallets.find((w) => w.id === 'cash_1')?.balance).toBe(750000);
    expect(overlay.budgetLimitOverrides['2026-12']?.Makanan).toBe(1500000);
    expect(overlay.savingGoals[0].currentAmount).toBe(250000);

    mockCreateSavingGoal.mockResolvedValue('real_goal_77');
    const synced = await flushOfflineQueue(uid);
    expect(synced).toBe(5);
    expect(mockEditTransaction).toHaveBeenCalledTimes(1);
    expect(mockTransferWalletBalance).toHaveBeenCalledTimes(1);
    expect(mockSaveMonthlyBudgetLimits).toHaveBeenCalledWith(uid, '2026-12', {
      Makanan: 1500000,
    });
    expect(mockDepositToSavingGoal).toHaveBeenCalledWith(uid, {
      goalId: 'real_goal_77',
      walletId: 'bca_1',
      amount: 250000,
    });
    expect(await listPendingOfflineOps(uid)).toHaveLength(0);
  });

  it('menyinkronkan pembaruan profil lengkap (nama dan tanggal lahir) saat kembali online', async () => {
    mockUpdateUserProfile.mockResolvedValue({
      displayName: 'Raka Pratama',
      birthDate: '1998-05-14',
    });

    await enqueueOfflineOp(uid, {
      kind: 'updateUserProfile',
      displayName: 'Raka Pratama',
      birthDate: '1998-05-14',
    });

    const onProfileSynced = vi.fn();
    const synced = await flushOfflineQueue(uid, { onProfileSynced });

    expect(synced).toBe(1);
    expect(mockUpdateUserProfile).toHaveBeenCalledWith(uid, {
      displayName: 'Raka Pratama',
      birthDate: '1998-05-14',
    });
    expect(onProfileSynced).toHaveBeenCalledWith({
      displayName: 'Raka Pratama',
      birthDate: '1998-05-14',
    });
    expect(await listPendingOfflineOps(uid)).toHaveLength(0);
  });
});
