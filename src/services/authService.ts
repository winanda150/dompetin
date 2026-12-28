import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../config/firebaseAuth';
import type { UserProfile } from '../types/finance';
import {
  isValidBirthDateString,
  normalizeBirthDate,
} from '../utils/seasonalTheme';

const MAX_DISPLAY_NAME_LENGTH = 120;
let pendingExplicitAuthCount = 0;

export function isExplicitAuthFlowInProgress(): boolean {
  return pendingExplicitAuthCount > 0;
}

function requireFirebaseAuthOnly() {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Konfigurasi Firebase belum diisi di variabel lingkungan VITE_FIREBASE_*.'
    );
  }
  return auth;
}

export async function ensureUserInitialized(
  firebaseUser: User,
  options?: {
    preferredDisplayName?: string;
    birthDate?: string | null;
    createDefaultWallet?: boolean;
  }
): Promise<UserProfile> {
  const { ensureUserInitialized: initProfile } = await import(
    './userProfileInit'
  );
  return initProfile(firebaseUser, options);
}

export async function subscribeUserProfileDoc(
  uid: string,
  onProfileChange: (profile: UserProfile) => void
): Promise<Unsubscribe> {
  if (!isFirebaseConfigured || !uid) {
    return () => {};
  }
  const [{ doc, onSnapshot }, { db }, { normalizeUserProfile }] =
    await Promise.all([
      import('firebase/firestore'),
      import('../config/firebase'),
      import('./schemaValidators'),
    ]);
  if (!db) {
    return () => {};
  }
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onProfileChange(normalizeUserProfile(uid, data));
        if (!snap.metadata?.fromCache) {
          void import('./userProfileInit').then(
            ({ syncMissingUserProfileFields }) =>
              syncMissingUserProfileFields(uid, data)
          );
        }
      }
    },
    () => {
      // Abaikan error jaringan sementara; cache persistentLocalCache tetap aktif
    }
  );
}

export function subscribeFirebaseAuthState(
  onUserChange: (user: User | null) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !auth) {
    onUserChange(null);
    return () => {};
  }
  return onAuthStateChanged(auth, onUserChange);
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
      case 'permission-denied':
        return 'Akses ditolak oleh kebijakan keamanan data.';
      default:
        return 'Terjadi kendala saat memproses autentikasi. Silakan coba lagi.';
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Terjadi kendala saat memproses autentikasi. Silakan coba lagi.';
}

export async function loginWithEmail(
  email: string,
  password: string,
  rememberSession = true
): Promise<UserProfile> {
  const firebaseAuth = requireFirebaseAuthOnly();
  pendingExplicitAuthCount += 1;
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
  } finally {
    pendingExplicitAuthCount = Math.max(0, pendingExplicitAuthCount - 1);
  }
}

export async function registerWithEmail(params: {
  displayName: string;
  email: string;
  password: string;
  birthDate?: string | null;
  createDefaultWallet?: boolean;
}): Promise<UserProfile> {
  const firebaseAuth = requireFirebaseAuthOnly();
  const cleanName = params.displayName.trim();
  if (!cleanName) {
    throw new Error('Nama lengkap wajib diisi untuk membuat akun.');
  }
  if (cleanName.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new Error(
      `Nama lengkap maksimal ${MAX_DISPLAY_NAME_LENGTH} karakter.`
    );
  }

  const rawBirthDate = (params.birthDate ?? '').trim();
  let normalizedBirthDate: string | null = null;
  if (rawBirthDate) {
    if (!isValidBirthDateString(rawBirthDate)) {
      throw new Error(
        'Tanggal lahir belum valid atau melebihi tanggal hari ini.'
      );
    }
    normalizedBirthDate = normalizeBirthDate(rawBirthDate);
  }

  pendingExplicitAuthCount += 1;
  try {
    await setPersistence(firebaseAuth, browserLocalPersistence);
    const credential = await createUserWithEmailAndPassword(
      firebaseAuth,
      params.email.trim(),
      params.password
    );
    await updateProfile(credential.user, { displayName: cleanName });
    return await ensureUserInitialized(credential.user, {
      preferredDisplayName: cleanName,
      birthDate: normalizedBirthDate,
      createDefaultWallet: params.createDefaultWallet ?? true,
    });
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  } finally {
    pendingExplicitAuthCount = Math.max(0, pendingExplicitAuthCount - 1);
  }
}

export async function loginWithGoogle(): Promise<UserProfile | null> {
  const firebaseAuth = requireFirebaseAuthOnly();
  pendingExplicitAuthCount += 1;
  try {
    await setPersistence(firebaseAuth, browserLocalPersistence);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(
      firebaseAuth,
      provider,
      browserPopupRedirectResolver
    );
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
  } finally {
    pendingExplicitAuthCount = Math.max(0, pendingExplicitAuthCount - 1);
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const firebaseAuth = requireFirebaseAuthOnly();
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

export async function updateUserProfile(
  uid: string,
  input: {
    displayName: string;
    birthDate?: string | null;
  }
): Promise<{ displayName: string; birthDate: string | null }> {
  const cleanName = input.displayName.trim();
  if (!cleanName) {
    throw new Error('Nama lengkap tidak boleh kosong.');
  }
  if (cleanName.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new Error(
      `Nama lengkap maksimal ${MAX_DISPLAY_NAME_LENGTH} karakter.`
    );
  }

  const hasBirthDateField = input.birthDate !== undefined;
  let normalizedBirthDate: string | null = null;
  if (typeof input.birthDate === 'string') {
    const trimmedBirth = input.birthDate.trim();
    if (trimmedBirth) {
      if (!isValidBirthDateString(trimmedBirth)) {
        throw new Error(
          'Tanggal lahir belum valid atau melebihi tanggal hari ini.'
        );
      }
      normalizedBirthDate = normalizeBirthDate(trimmedBirth);
    }
  }

  const firebaseAuth = requireFirebaseAuthOnly();
  if (firebaseAuth.currentUser) {
    await updateProfile(firebaseAuth.currentUser, {
      displayName: cleanName,
    });
  }

  const [{ Timestamp, doc, updateDoc }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('../config/firebase'),
  ]);

  if (db) {
    const patch: Record<string, unknown> = {
      displayName: cleanName,
      updatedAt: Timestamp.now(),
    };
    if (hasBirthDateField) {
      patch.birthDate = normalizedBirthDate;
    }
    await updateDoc(doc(db, 'users', uid), patch);
  }

  return {
    displayName: cleanName,
    birthDate: normalizedBirthDate,
  };
}

export async function updateUserDisplayName(
  uid: string,
  displayName: string
): Promise<string> {
  const res = await updateUserProfile(uid, { displayName });
  return res.displayName;
}

export async function logoutFirebaseUser(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
  const { clearFirestoreLocalCache } = await import('../config/firebase');
  await clearFirestoreLocalCache();
}
