import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import {
  createEmptyBudget,
  type AuthProviderType,
  type UserProfile,
} from '../types/finance';
import { toLocalMonthKey } from '../utils/dateGrouping';
import { normalizeBirthDate } from '../utils/seasonalTheme';
import {
  USER_PROFILE_SCHEMA_DEFAULTS,
  buildMissingUserProfileFields,
} from './schemaBackfill';
import { normalizeUserProfile } from './schemaValidators';

export { USER_PROFILE_SCHEMA_DEFAULTS, buildMissingUserProfileFields };

const USER_BACKFILL_WRITE_TIMEOUT_MS = 1800;
const attemptedProfileBackfills = new Map<string, string>();

export function resetUserProfileBackfillCacheForTests(): void {
  attemptedProfileBackfills.clear();
}

/**
 * Menambahkan field baru yang belum ada pada dokumen `users/{uid}` di Firestore
 * tanpa menimpa nilai eksisting (seperti `role: 'developer'` atau `birthDate` yang sudah diisi).
 */
export async function syncMissingUserProfileFields(
  uid: string,
  existingData: Record<string, unknown>,
  options?: {
    birthDate?: string | null;
  }
): Promise<Record<string, unknown> | null> {
  if (!isFirebaseConfigured || !db || !uid) {
    return null;
  }

  const now = Timestamp.now();
  const missingFields = buildMissingUserProfileFields(existingData, {
    birthDate: options?.birthDate,
    fallbackCreatedAt: now,
  });

  if (!missingFields) {
    return null;
  }

  const signature = Object.keys(missingFields).sort().join(',');
  if (attemptedProfileBackfills.get(uid) === signature) {
    return missingFields;
  }
  attemptedProfileBackfills.set(uid, signature);

  const userRef = doc(db, 'users', uid);
  const writePromise = updateDoc(userRef, {
    ...missingFields,
    updatedAt: now,
  }).catch((err) => {
    // Hapus kunci percobaan agar dapat dicoba ulang saat aturan/jaringan pulih
    if (attemptedProfileBackfills.get(uid) === signature) {
      attemptedProfileBackfills.delete(uid);
    }
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('[Dompetin] Backfill schema users/{uid} gagal:', err);
    }
  });

  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!isOffline) {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    await Promise.race([
      writePromise.finally(() => {
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
        }
      }),
      new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, USER_BACKFILL_WRITE_TIMEOUT_MS);
      }),
    ]);
  }

  return missingFields;
}

export async function ensureUserInitialized(
  firebaseUser: User,
  options?: {
    preferredDisplayName?: string;
    birthDate?: string | null;
    createDefaultWallet?: boolean;
  }
): Promise<UserProfile> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Konfigurasi Firebase belum diisi di variabel lingkungan VITE_FIREBASE_*.'
    );
  }

  const firestore = db;
  const userRef = doc(firestore, 'users', firebaseUser.uid);
  const existingSnap = await getDoc(userRef);
  const firebasePhotoUrl =
    typeof firebaseUser.photoURL === 'string' && firebaseUser.photoURL.trim()
      ? firebaseUser.photoURL.trim().slice(0, 512)
      : null;

  if (existingSnap.exists()) {
    const existingData = existingSnap.data();
    const patchedFields = await syncMissingUserProfileFields(
      firebaseUser.uid,
      existingData,
      { birthDate: options?.birthDate }
    );
    const mergedData: Record<string, unknown> = patchedFields
      ? { ...existingData, ...patchedFields }
      : { ...existingData };

    if (firebasePhotoUrl && existingData.photoURL !== firebasePhotoUrl) {
      mergedData.photoURL = firebasePhotoUrl;
      void updateDoc(userRef, {
        photoURL: firebasePhotoUrl,
        updatedAt: Timestamp.now(),
      }).catch(() => {
        // Best-effort sync; foto tetap tersedia dari Firebase Auth
      });
    }

    return normalizeUserProfile(firebaseUser.uid, mergedData);
  }

  const providerId = firebaseUser.providerData[0]?.providerId;
  const authProvider: AuthProviderType =
    providerId === 'google.com' ? 'google.com' : 'password';

  const rawDisplayName =
    options?.preferredDisplayName?.trim() ||
    firebaseUser.displayName?.trim() ||
    firebaseUser.email?.split('@')[0]?.trim() ||
    'Pengguna Dompetin';
  const displayName = rawDisplayName.slice(0, 120) || 'Pengguna Dompetin';
  const cleanEmail = (firebaseUser.email || '').trim().slice(0, 254);
  const normalizedBirthDate = normalizeBirthDate(options?.birthDate);

  const now = Timestamp.now();
  const currentMonth = toLocalMonthKey(new Date());
  const emptyBudget = createEmptyBudget(currentMonth);

  const walletsQuery = query(
    collection(firestore, 'users', firebaseUser.uid, 'wallets'),
    limit(1)
  );
  const existingWallets = await getDocs(walletsQuery);
  const shouldSeedWallet =
    (options?.createDefaultWallet ?? true) && existingWallets.empty;

  const budgetRef = doc(
    firestore,
    'users',
    firebaseUser.uid,
    'budgets',
    currentMonth
  );

  const existingProfileRawData = await runTransaction<
    Record<string, unknown> | null
  >(firestore, async (tx) => {
    // Seluruh operasi tx.get WAJIB dijalankan sebelum tx.set/tx.update
    const [profileCheck, budgetCheck] = await Promise.all([
      tx.get(userRef),
      tx.get(budgetRef),
    ]);

    let existingRaw: Record<string, unknown> | null = null;

    if (!profileCheck.exists()) {
      tx.set(userRef, {
        uid: firebaseUser.uid,
        displayName,
        email: cleanEmail,
        ...USER_PROFILE_SCHEMA_DEFAULTS,
        authProvider,
        photoURL: firebasePhotoUrl,
        birthDate: normalizedBirthDate,
        createdAt: now,
      });
    } else {
      existingRaw = profileCheck.data();
    }

    if (!budgetCheck.exists()) {
      tx.set(budgetRef, {
        monthKey: currentMonth,
        totalLimit: emptyBudget.totalLimit,
        totalSpent: 0,
        totalIncome: 0,
        categories: emptyBudget.categories,
        updatedAt: now,
      });
    }

    if (shouldSeedWallet) {
      const defaultWalletRef = doc(
        collection(firestore, 'users', firebaseUser.uid, 'wallets')
      );
      tx.set(defaultWalletRef, {
        name: 'Uang Tunai',
        type: 'cash',
        accountMask: 'Dompet Fisik',
        balance: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    return existingRaw;
  });

  if (existingProfileRawData) {
    const patchedFields = await syncMissingUserProfileFields(
      firebaseUser.uid,
      existingProfileRawData,
      { birthDate: options?.birthDate }
    );
    return normalizeUserProfile(
      firebaseUser.uid,
      patchedFields
        ? { ...existingProfileRawData, ...patchedFields }
        : existingProfileRawData
    );
  }

  return {
    uid: firebaseUser.uid,
    displayName,
    email: cleanEmail,
    currency: 'IDR',
    authProvider,
    photoURL: firebasePhotoUrl,
    role: null,
    birthDate: normalizedBirthDate,
    createdAt: now.toDate(),
  };
}
