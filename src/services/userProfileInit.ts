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
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import {
  createEmptyBudget,
  type AuthProviderType,
  type UserProfile,
} from '../types/finance';
import { toLocalMonthKey } from '../utils/dateGrouping';
import { normalizeUserProfile } from './schemaValidators';

export async function ensureUserInitialized(
  firebaseUser: User,
  options?: {
    preferredDisplayName?: string;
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

  if (existingSnap.exists()) {
    return normalizeUserProfile(firebaseUser.uid, existingSnap.data());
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

  let resolvedProfile: UserProfile | null = null;

  await runTransaction(firestore, async (tx) => {
    // Seluruh operasi tx.get WAJIB dijalankan sebelum tx.set/tx.update
    const [profileCheck, budgetCheck] = await Promise.all([
      tx.get(userRef),
      tx.get(budgetRef),
    ]);

    if (!profileCheck.exists()) {
      tx.set(userRef, {
        uid: firebaseUser.uid,
        displayName,
        email: cleanEmail,
        currency: 'IDR',
        authProvider,
        createdAt: now,
      });
    } else {
      resolvedProfile = normalizeUserProfile(
        firebaseUser.uid,
        profileCheck.data()
      );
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
  });

  if (resolvedProfile) {
    return resolvedProfile;
  }

  return {
    uid: firebaseUser.uid,
    displayName,
    email: cleanEmail,
    currency: 'IDR',
    authProvider,
    createdAt: now.toDate(),
  };
}
