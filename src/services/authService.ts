import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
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
import { auth, db, isFirebaseConfigured } from '../config/firebase';
import {
  createEmptyBudget,
  type AuthProviderType,
  type UserProfile,
} from '../types/finance';
import { toLocalMonthKey } from '../utils/dateGrouping';
import { normalizeUserProfile } from './schemaValidators';

function requireFirebaseAuth() {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error(
      'Konfigurasi Firebase belum diisi di variabel lingkungan VITE_FIREBASE_*. Salin .env.example ke .env.local lalu jalankan ulang aplikasi.'
    );
  }
  return { auth, db };
}

export function mapFirebaseAuthError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code: unknown }).code);
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Email atau kata sandi belum sesuai. Periksa kembali lalu coba lagi.';
      case 'auth/invalid-email':
        return 'Format alamat email belum valid.';
      case 'auth/email-already-in-use':
        return 'Email ini sudah terdaftar. Silakan masuk atau gunakan menu Lupa kata sandi.';
      case 'auth/weak-password':
        return 'Kata sandi minimal 6 karakter agar akun Anda tetap aman.';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Jendela masuk Google ditutup sebelum proses selesai.';
      case 'auth/unauthorized-domain':
        return 'Domain ini belum terdaftar di Authorized Domains pada Firebase Authentication.';
      case 'auth/network-request-failed':
        return 'Koneksi jaringan terputus. Periksa internet Anda lalu coba kembali.';
      default:
        break;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Terjadi kendala saat memproses autentikasi. Silakan coba lagi.';
}

export async function ensureUserInitialized(
  firebaseUser: User,
  options?: {
    preferredDisplayName?: string;
    createDefaultWallet?: boolean;
  }
): Promise<UserProfile> {
  const { db: firestore } = requireFirebaseAuth();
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

export async function loginWithEmail(
  email: string,
  password: string,
  rememberSession = true
): Promise<UserProfile> {
  const { auth: firebaseAuth } = requireFirebaseAuth();
  try {
    await setPersistence(
      firebaseAuth,
      rememberSession ? browserLocalPersistence : browserSessionPersistence
    );
    const credential = await signInWithEmailAndPassword(
      firebaseAuth,
      email.trim(),
      password
    );
    return await ensureUserInitialized(credential.user, {
      createDefaultWallet: false,
    });
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function registerWithEmail(params: {
  displayName: string;
  email: string;
  password: string;
  createDefaultWallet?: boolean;
}): Promise<UserProfile> {
  const { auth: firebaseAuth } = requireFirebaseAuth();
  const cleanName = params.displayName.trim();
  if (!cleanName) {
    throw new Error('Nama lengkap wajib diisi untuk membuat akun.');
  }

  try {
    const credential = await createUserWithEmailAndPassword(
      firebaseAuth,
      params.email.trim(),
      params.password
    );
    await updateProfile(credential.user, { displayName: cleanName });
    return await ensureUserInitialized(credential.user, {
      preferredDisplayName: cleanName,
      createDefaultWallet: params.createDefaultWallet ?? true,
    });
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function loginWithGoogle(): Promise<UserProfile | null> {
  const { auth: firebaseAuth } = requireFirebaseAuth();
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(firebaseAuth, provider);
    return await ensureUserInitialized(result.user, {
      createDefaultWallet: true,
    });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err) {
      const code = String((err as { code: unknown }).code);
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return null;
      }
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { auth: firebaseAuth } = requireFirebaseAuth();
  const trimmed = email.trim();
  if (!trimmed) {
    throw new Error('Masukkan alamat email terdaftar terlebih dulu.');
  }
  try {
    await sendPasswordResetEmail(firebaseAuth, trimmed);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function logoutFirebaseUser(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
}
