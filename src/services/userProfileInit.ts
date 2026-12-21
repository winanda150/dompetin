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

  const displayName =
    options?.preferredDisplayName?.trim() ||
    firebaseUser.displayName?.trim() ||
    firebaseUser.email?.split('@')[0] ||
    'Pengguna Dompetin';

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

  await runTransaction(firestore, async (tx) => {
    const profileCheck = await tx.get(userRef);
    if (!profileCheck.exists()) {
      tx.set(userRef, {
        uid: firebaseUser.uid,
        displayName,
        email: firebaseUser.email || '',
        currency: 'IDR',
        authProvider,
        createdAt: now,
      });
    }

    const budgetRef = doc(
      firestore,
      'users',
      firebaseUser.uid,
      'budgets',
      currentMonth
    );
    const budgetCheck = await tx.get(budgetRef);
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

  return {
    uid: firebaseUser.uid,
    displayName,
    email: firebaseUser.email || '',
    currency: 'IDR',
    authProvider,
    createdAt: now.toDate(),
  };
}
