import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockDoc,
  mockCollection,
  mockGetDocs,
  mockUpdateDoc,
  mockBatchUpdate,
  mockBatchCommit,
  mockWriteBatch,
  mockTimestampNow,
} = vi.hoisted(() => {
  const batchUpdate = vi.fn();
  const batchCommit = vi.fn(() => Promise.resolve());
  return {
    mockDoc: vi.fn((_db: unknown, ...segments: string[]) => ({
      path: segments.join('/'),
    })),
    mockCollection: vi.fn((_db: unknown, ...segments: string[]) => ({
      path: segments.join('/'),
    })),
    mockGetDocs: vi.fn(),
    mockUpdateDoc: vi.fn(() => Promise.resolve()),
    mockBatchUpdate: batchUpdate,
    mockBatchCommit: batchCommit,
    mockWriteBatch: vi.fn(() => ({
      update: batchUpdate,
      commit: batchCommit,
    })),
    mockTimestampNow: vi.fn(() => ({ seconds: 1798489000, nanoseconds: 0 })),
  };
});

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>(
    'firebase/firestore'
  );
  return {
    ...actual,
    doc: mockDoc,
    collection: mockCollection,
    getDocs: mockGetDocs,
    updateDoc: mockUpdateDoc,
    writeBatch: mockWriteBatch,
    Timestamp: {
      ...actual.Timestamp,
      now: mockTimestampNow,
    },
  };
});

vi.mock('../../config/firebase', () => ({
  db: { mocked: true },
  isFirebaseConfigured: true,
}));

import {
  buildMissingBudgetFields,
  buildMissingSavingGoalFields,
  buildMissingTransactionFields,
  buildMissingWalletFields,
  resetAllSchemaBackfillCachesForTests,
  runUserCollectionsSchemaSweep,
  syncMissingSubcollectionDocs,
} from '../schemaBackfill';

describe('schemaBackfill (seluruh subkoleksi Firestore)', () => {
  beforeEach(() => {
    resetAllSchemaBackfillCachesForTests();
    mockDoc.mockClear();
    mockCollection.mockClear();
    mockGetDocs.mockReset();
    mockUpdateDoc.mockReset();
    mockUpdateDoc.mockResolvedValue(undefined);
    mockBatchUpdate.mockClear();
    mockBatchCommit.mockReset();
    mockBatchCommit.mockResolvedValue(undefined);
    mockWriteBatch.mockClear();
  });

  it('melengkapi field wallets lama yang belum memiliki accountMask, isActive, dan createdAt', () => {
    const updatedTs = { seconds: 1700000000, nanoseconds: 0 };
    expect(
      buildMissingWalletFields(
        {
          name: 'Uang Tunai',
          type: 'cash',
          balance: 500000,
          updatedAt: updatedTs,
        },
        { fallbackTimestamp: { seconds: 1798489000, nanoseconds: 0 } }
      )
    ).toEqual({
      accountMask: null,
      isActive: true,
      createdAt: updatedTs,
    });

    expect(
      buildMissingWalletFields({
        name: 'Bank BCA',
        type: 'bank',
        accountMask: '•••• 4821',
        balance: 1000000,
        isActive: true,
        createdAt: updatedTs,
        updatedAt: updatedTs,
      })
    ).toBeNull();
  });

  it('melengkapi field transactions lama sambil melindungi targetWalletId pada tipe transfer', () => {
    const ts = { seconds: 1700000000, nanoseconds: 0 };
    expect(
      buildMissingTransactionFields({
        type: 'expense',
        amount: 25000,
        walletId: 'cash_1',
        category: 'Makanan',
        occurredAt: ts,
        monthKey: '2026-12',
        createdAt: ts,
      })
    ).toEqual({
      targetWalletId: null,
      note: null,
      goalId: null,
    });

    // Transfer yang sudah punya targetWalletId hanya dibackfill goalId/note bila kosong
    expect(
      buildMissingTransactionFields({
        type: 'transfer',
        amount: 100000,
        walletId: 'bca_1',
        targetWalletId: 'gopay_1',
        category: 'Pindah Saldo',
        occurredAt: ts,
        monthKey: '2026-12',
        createdAt: ts,
      })
    ).toEqual({
      note: null,
      goalId: null,
    });

    // Transfer tanpa targetWalletId tidak boleh dipaksa null (aturan firestore.rules)
    expect(
      buildMissingTransactionFields({
        type: 'transfer',
        amount: 100000,
        walletId: 'bca_1',
        category: 'Pindah Saldo',
        note: 'Transfer lama',
        goalId: null,
        occurredAt: ts,
        monthKey: '2026-12',
        createdAt: ts,
      })
    ).toBeNull();
  });

  it('melengkapi createdAt dan kategori yang belum ada pada budgets sambil menjaga nilai eksisting', () => {
    const ts = { seconds: 1700000000, nanoseconds: 0 };
    const patch = buildMissingBudgetFields(
      '2026-12',
      {
        monthKey: '2026-12',
        totalLimit: 5000000,
        totalSpent: 150000,
        totalIncome: 3000000,
        categories: {
          Makanan: { limit: 2500000, spent: 150000 },
        },
        updatedAt: ts,
      },
      { fallbackTimestamp: ts }
    );

    expect(patch).toEqual({
      createdAt: ts,
      categories: {
        Makanan: { limit: 2500000, spent: 150000 },
        Belanja: { limit: 1000000, spent: 0 },
        Transport: { limit: 800000, spent: 0 },
        Minuman: { limit: 300000, spent: 0 },
        Tagihan: { limit: 900000, spent: 0 },
        Lainnya: { limit: null, spent: 0 },
      },
    });
  });

  it('melengkapi field savingGoals lama yang belum memiliki createdAt/icon/deadlineLabel', () => {
    const ts = { seconds: 1700000000, nanoseconds: 0 };
    expect(
      buildMissingSavingGoalFields({
        title: 'Dana Darurat',
        targetAmount: 10000000,
        currentAmount: 2000000,
        updatedAt: ts,
      })
    ).toEqual({
      deadlineLabel: 'Fleksibel',
      icon: 'savings',
      createdAt: ts,
    });
  });

  it('menggunakan writeBatch untuk banyak dokumen & fallback ke updateDoc per dokumen jika batch gagal', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockBatchCommit.mockRejectedValueOnce(new Error('partial-rule-failure'));
    mockUpdateDoc
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('invalid-doc'));

    await syncMissingSubcollectionDocs('u1', 'transactions', [
      { docId: 'tx1', patch: { goalId: null } },
      { docId: 'tx2', patch: { goalId: null } },
    ]);

    expect(mockWriteBatch).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(2);
    expect(mockUpdateDoc).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    // tx1 sudah berhasil saat fallback jadi tidak diulang; tx2 gagal sehingga boleh dicoba ulang
    mockUpdateDoc.mockResolvedValueOnce(undefined);
    const retried = await syncMissingSubcollectionDocs('u1', 'transactions', [
      { docId: 'tx1', patch: { goalId: null } },
      { docId: 'tx2', patch: { goalId: null } },
    ]);
    expect(retried).toBe(1);
    expect(mockUpdateDoc).toHaveBeenCalledTimes(3);
    warnSpy.mockRestore();
  });

  it('menjalankan runUserCollectionsSchemaSweep sekali per sesi UID untuk seluruh subkoleksi', async () => {
    const ts = { seconds: 1700000000, nanoseconds: 0 };

    mockGetDocs.mockImplementation(async (colRef: { path: string }) => {
      if (colRef.path.endsWith('/wallets')) {
        return {
          empty: false,
          docs: [
            {
              id: 'w1',
              data: () => ({
                name: 'Cash',
                type: 'cash',
                balance: 10000,
                updatedAt: ts,
              }),
            },
          ],
        };
      }
      if (colRef.path.endsWith('/transactions')) {
        return {
          empty: false,
          docs: [
            {
              id: 't1',
              data: () => ({
                type: 'expense',
                amount: 5000,
                walletId: 'w1',
                category: 'Makanan',
                occurredAt: ts,
                monthKey: '2026-12',
                createdAt: ts,
              }),
            },
          ],
        };
      }
      if (colRef.path.endsWith('/budgets')) {
        return {
          empty: false,
          docs: [
            {
              id: '2026-12',
              data: () => ({
                monthKey: '2026-12',
                totalLimit: 5000000,
                totalSpent: 5000,
                totalIncome: 0,
                categories: {
                  Makanan: { limit: 2000000, spent: 5000 },
                  Belanja: { limit: 1000000, spent: 0 },
                  Transport: { limit: 800000, spent: 0 },
                  Minuman: { limit: 300000, spent: 0 },
                  Tagihan: { limit: 900000, spent: 0 },
                  Lainnya: { limit: null, spent: 0 },
                },
                updatedAt: ts,
              }),
            },
          ],
        };
      }
      return {
        empty: false,
        docs: [
          {
            id: 'g1',
            data: () => ({
              title: 'Laptop',
              targetAmount: 15000000,
              currentAmount: 1000000,
              deadlineLabel: 'Des 2027',
              icon: 'laptop_mac',
              updatedAt: ts,
            }),
          },
        ],
      };
    });

    const summary = await runUserCollectionsSchemaSweep('u-sweep');
    expect(summary).toEqual({
      wallets: 1,
      transactions: 1,
      budgets: 1,
      savingGoals: 1,
    });
    expect(mockUpdateDoc).toHaveBeenCalledTimes(4);

    // Pemanggilan kedua dalam sesi yang sama tidak mengulang sweep
    const secondRun = await runUserCollectionsSchemaSweep('u-sweep');
    expect(secondRun).toBeNull();
    expect(mockGetDocs).toHaveBeenCalledTimes(4);
  });
});
