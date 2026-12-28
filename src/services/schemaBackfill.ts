import {
  Timestamp,
  collection,
  doc,
  getDocs,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import {
  DEFAULT_CATEGORY_LIMITS,
  EXPENSE_CATEGORIES,
} from '../types/finance';
import { normalizeBirthDate } from '../utils/seasonalTheme';

/**
 * Nilai bawaan schema dokumen `users/{uid}` untuk inisialisasi akun baru
 * sekaligus *backfill* otomatis bagi akun lama.
 *
 * Catatan keamanan: `role` selalu diisi `null` oleh klien (dikunci di `firestore.rules`)
 * dan hanya diubah menjadi `'developer'` melalui Firebase Console / Admin SDK.
 */
export const USER_PROFILE_SCHEMA_DEFAULTS = {
  currency: 'IDR',
  role: null,
  birthDate: null,
} as const;

export const WALLET_SCHEMA_DEFAULTS = {
  accountMask: null,
  isActive: true,
} as const;

export const TRANSACTION_SCHEMA_DEFAULTS = {
  targetWalletId: null,
  note: null,
  goalId: null,
} as const;

export const SAVING_GOAL_SCHEMA_DEFAULTS = {
  deadlineLabel: 'Fleksibel',
  icon: 'savings',
} as const;

export type BackfillSubcollectionName =
  | 'wallets'
  | 'transactions'
  | 'budgets'
  | 'savingGoals';

export interface SubcollectionBackfillEntry {
  docId: string;
  patch: Record<string, unknown>;
}

const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_BATCH_WRITES = 400;

const attemptedDocBackfills = new Map<string, string>();
const sweptSessionUids = new Set<string>();

export function hasOwnSchemaField(
  data: Record<string, unknown>,
  key: string
): boolean {
  return (
    Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined
  );
}

/**
 * Menghasilkan patch field yang belum ada pada dokumen `users/{uid}`.
 * Mengembalikan `null` bila seluruh field schema sudah lengkap.
 */
export function buildMissingUserProfileFields(
  existingData: Record<string, unknown>,
  options?: {
    birthDate?: string | null;
    fallbackCreatedAt?: unknown;
  }
): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {};
  const normalizedOptionBirthDate = normalizeBirthDate(options?.birthDate);

  for (const [key, defaultValue] of Object.entries(
    USER_PROFILE_SCHEMA_DEFAULTS
  )) {
    if (!hasOwnSchemaField(existingData, key)) {
      patch[key] =
        key === 'birthDate'
          ? (normalizedOptionBirthDate ?? defaultValue)
          : defaultValue;
    }
  }

  if (
    !hasOwnSchemaField(existingData, 'createdAt') &&
    options?.fallbackCreatedAt !== undefined
  ) {
    patch.createdAt = options.fallbackCreatedAt;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * Menghasilkan patch field yang belum ada pada dokumen `wallets/{walletId}`.
 */
export function buildMissingWalletFields(
  existingData: Record<string, unknown>,
  options?: { fallbackTimestamp?: unknown }
): Record<string, unknown> | null {
  if (
    typeof existingData.name !== 'string' ||
    !existingData.name.trim() ||
    typeof existingData.balance !== 'number'
  ) {
    return null;
  }

  const patch: Record<string, unknown> = {};
  for (const [key, defaultValue] of Object.entries(WALLET_SCHEMA_DEFAULTS)) {
    if (!hasOwnSchemaField(existingData, key)) {
      patch[key] = defaultValue;
    }
  }

  if (!hasOwnSchemaField(existingData, 'createdAt')) {
    const fallbackCreated =
      existingData.updatedAt ?? options?.fallbackTimestamp;
    if (fallbackCreated !== undefined) {
      patch.createdAt = fallbackCreated;
    }
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * Menghasilkan patch field yang belum ada pada dokumen `transactions/{txId}`.
 * Melindungi `targetWalletId` agar tidak menimpa/mengisi `null` pada tipe `transfer`.
 */
export function buildMissingTransactionFields(
  existingData: Record<string, unknown>
): Record<string, unknown> | null {
  const txType = existingData.type;
  if (
    (txType !== 'expense' && txType !== 'income' && txType !== 'transfer') ||
    typeof existingData.amount !== 'number' ||
    typeof existingData.walletId !== 'string' ||
    typeof existingData.category !== 'string' ||
    !hasOwnSchemaField(existingData, 'occurredAt') ||
    !hasOwnSchemaField(existingData, 'createdAt') ||
    !hasOwnSchemaField(existingData, 'monthKey')
  ) {
    return null;
  }

  const patch: Record<string, unknown> = {};

  for (const [key, defaultValue] of Object.entries(
    TRANSACTION_SCHEMA_DEFAULTS
  )) {
    if (key === 'targetWalletId' && txType === 'transfer') {
      continue;
    }
    if (!hasOwnSchemaField(existingData, key)) {
      patch[key] = defaultValue;
    }
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * Menghasilkan patch field/kategori yang belum ada pada dokumen `budgets/{monthId}`.
 */
export function buildMissingBudgetFields(
  monthId: string,
  existingData: Record<string, unknown>,
  options?: { fallbackTimestamp?: unknown }
): Record<string, unknown> | null {
  if (
    !MONTH_KEY_PATTERN.test(monthId) ||
    typeof existingData.totalLimit !== 'number' ||
    typeof existingData.totalSpent !== 'number' ||
    typeof existingData.totalIncome !== 'number'
  ) {
    return null;
  }

  const patch: Record<string, unknown> = {};

  if (!hasOwnSchemaField(existingData, 'createdAt')) {
    const fallbackCreated =
      existingData.updatedAt ?? options?.fallbackTimestamp;
    if (fallbackCreated !== undefined) {
      patch.createdAt = fallbackCreated;
    }
  }

  const rawCategories =
    existingData.categories && typeof existingData.categories === 'object'
      ? (existingData.categories as Record<string, unknown>)
      : {};

  let hasMissingCategory = false;
  const mergedCategories: Record<string, unknown> = { ...rawCategories };

  for (const cat of EXPENSE_CATEGORIES) {
    const entry = rawCategories[cat];
    if (!entry || typeof entry !== 'object') {
      mergedCategories[cat] = {
        limit: cat === 'Lainnya' ? null : DEFAULT_CATEGORY_LIMITS[cat],
        spent: 0,
      };
      hasMissingCategory = true;
    } else {
      const catObj = entry as Record<string, unknown>;
      if (!hasOwnSchemaField(catObj, 'limit') || !hasOwnSchemaField(catObj, 'spent')) {
        mergedCategories[cat] = {
          limit:
            cat === 'Lainnya'
              ? null
              : hasOwnSchemaField(catObj, 'limit')
                ? catObj.limit
                : DEFAULT_CATEGORY_LIMITS[cat],
          spent: hasOwnSchemaField(catObj, 'spent') ? catObj.spent : 0,
        };
        hasMissingCategory = true;
      }
    }
  }

  if (hasMissingCategory) {
    patch.categories = mergedCategories;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * Menghasilkan patch field yang belum ada pada dokumen `savingGoals/{goalId}`.
 */
export function buildMissingSavingGoalFields(
  existingData: Record<string, unknown>,
  options?: { fallbackTimestamp?: unknown }
): Record<string, unknown> | null {
  if (
    typeof existingData.title !== 'string' ||
    !existingData.title.trim() ||
    typeof existingData.targetAmount !== 'number' ||
    typeof existingData.currentAmount !== 'number'
  ) {
    return null;
  }

  const patch: Record<string, unknown> = {};
  for (const [key, defaultValue] of Object.entries(
    SAVING_GOAL_SCHEMA_DEFAULTS
  )) {
    if (!hasOwnSchemaField(existingData, key)) {
      patch[key] = defaultValue;
    }
  }

  if (!hasOwnSchemaField(existingData, 'createdAt')) {
    const fallbackCreated =
      existingData.updatedAt ?? options?.fallbackTimestamp;
    if (fallbackCreated !== undefined) {
      patch.createdAt = fallbackCreated;
    }
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

function makeAttemptKey(
  uid: string,
  collectionName: BackfillSubcollectionName,
  docId: string
): string {
  return `${uid}:${collectionName}:${docId}`;
}

export function resetAllSchemaBackfillCachesForTests(): void {
  attemptedDocBackfills.clear();
  sweptSessionUids.clear();
}

/**
 * Menjalankan backfill schema secara non-blocking untuk sekumpulan dokumen
 * pada subkoleksi `users/{uid}/{collectionName}` tanpa duplikasi antar snapshot.
 */
export async function syncMissingSubcollectionDocs(
  uid: string,
  collectionName: BackfillSubcollectionName,
  entries: readonly SubcollectionBackfillEntry[]
): Promise<number> {
  if (!isFirebaseConfigured || !db || !uid || entries.length === 0) {
    return 0;
  }

  const now = Timestamp.now();
  const pendingEntries: Array<{
    attemptKey: string;
    signature: string;
    docId: string;
    patch: Record<string, unknown>;
  }> = [];

  for (const entry of entries) {
    const keys = Object.keys(entry.patch).sort();
    if (keys.length === 0) continue;
    const signature = keys.join(',');
    const attemptKey = makeAttemptKey(uid, collectionName, entry.docId);
    if (attemptedDocBackfills.get(attemptKey) === signature) {
      continue;
    }
    attemptedDocBackfills.set(attemptKey, signature);
    pendingEntries.push({
      attemptKey,
      signature,
      docId: entry.docId,
      patch: entry.patch,
    });
  }

  if (pendingEntries.length === 0) {
    return 0;
  }

  const firestore = db;

  for (let i = 0; i < pendingEntries.length; i += MAX_BATCH_WRITES) {
    const chunk = pendingEntries.slice(i, i + MAX_BATCH_WRITES);
    try {
      if (chunk.length === 1) {
        const item = chunk[0];
        await updateDoc(doc(firestore, 'users', uid, collectionName, item.docId), {
          ...item.patch,
          updatedAt: now,
        });
      } else {
        const batch = writeBatch(firestore);
        for (const item of chunk) {
          batch.update(doc(firestore, 'users', uid, collectionName, item.docId), {
            ...item.patch,
            updatedAt: now,
          });
        }
        await batch.commit();
      }
    } catch (err) {
      if (chunk.length > 1) {
        // Jika satu dokumen di batch bermasalah, coba update per dokumen agar dokumen lain tetap terupdate
        const results = await Promise.allSettled(
          chunk.map((item) =>
            updateDoc(doc(firestore, 'users', uid, collectionName, item.docId), {
              ...item.patch,
              updatedAt: now,
            })
          )
        );
        results.forEach((res, idx) => {
          if (res.status === 'rejected') {
            const item = chunk[idx];
            if (attemptedDocBackfills.get(item.attemptKey) === item.signature) {
              attemptedDocBackfills.delete(item.attemptKey);
            }
          }
        });
      } else if (
        attemptedDocBackfills.get(chunk[0].attemptKey) === chunk[0].signature
      ) {
        attemptedDocBackfills.delete(chunk[0].attemptKey);
      }

      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn(
          `[Dompetin] Backfill schema ${collectionName} gagal:`,
          err
        );
      }
    }
  }

  return pendingEntries.length;
}

export function buildSubcollectionEntriesFromDocs(
  collectionName: BackfillSubcollectionName,
  docs: ReadonlyArray<{ id: string; data: () => DocumentData }>,
  now: Timestamp = Timestamp.now()
): SubcollectionBackfillEntry[] {
  const entries: SubcollectionBackfillEntry[] = [];

  for (const snap of docs) {
    const raw = snap.data();
    let patch: Record<string, unknown> | null = null;

    switch (collectionName) {
      case 'wallets':
        patch = buildMissingWalletFields(raw, { fallbackTimestamp: now });
        break;
      case 'transactions':
        patch = buildMissingTransactionFields(raw);
        break;
      case 'budgets':
        patch = buildMissingBudgetFields(snap.id, raw, {
          fallbackTimestamp: now,
        });
        break;
      case 'savingGoals':
        patch = buildMissingSavingGoalFields(raw, { fallbackTimestamp: now });
        break;
    }

    if (patch) {
      entries.push({ docId: snap.id, patch });
    }
  }

  return entries;
}

export interface SchemaSweepSummary {
  wallets: number;
  transactions: number;
  budgets: number;
  savingGoals: number;
}

/**
 * Menyapu seluruh subkoleksi milik pengguna (`wallets`, `transactions`, `budgets`, `savingGoals`)
 * satu kali per sesi login untuk memastikan dokumen lama yang belum tersentuh paginasi/tab aktif
 * juga memperoleh field schema terbaru di Firestore.
 */
export async function runUserCollectionsSchemaSweep(
  uid: string
): Promise<SchemaSweepSummary | null> {
  if (!isFirebaseConfigured || !db || !uid) {
    return null;
  }
  if (
    typeof navigator !== 'undefined' &&
    navigator.onLine === false
  ) {
    return null;
  }
  if (sweptSessionUids.has(uid)) {
    return null;
  }
  sweptSessionUids.add(uid);

  const firestore = db;
  const now = Timestamp.now();
  const collections: BackfillSubcollectionName[] = [
    'wallets',
    'transactions',
    'budgets',
    'savingGoals',
  ];
  const summary: SchemaSweepSummary = {
    wallets: 0,
    transactions: 0,
    budgets: 0,
    savingGoals: 0,
  };

  await Promise.all(
    collections.map(async (colName) => {
      try {
        const snap = await getDocs(collection(firestore, 'users', uid, colName));
        if (snap.empty) return;
        const entries = buildSubcollectionEntriesFromDocs(
          colName,
          snap.docs,
          now
        );
        if (entries.length === 0) return;
        summary[colName] = await syncMissingSubcollectionDocs(
          uid,
          colName,
          entries
        );
      } catch (err) {
        if (
          typeof console !== 'undefined' &&
          typeof console.warn === 'function'
        ) {
          console.warn(`[Dompetin] Sweep schema ${colName} gagal:`, err);
        }
      }
    })
  );

  return summary;
}
