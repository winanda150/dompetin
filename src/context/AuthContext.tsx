import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserProfile } from '../types/finance';

const AUTH_SESSION_HINT_KEY = 'dompetin_auth_hint';

const isFirebaseConfigured = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY?.trim() &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
);

function getSafeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    const store = window[kind];
    if (store && typeof store.getItem === 'function') {
      return store;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function hasFirebaseAuthKey(store: Storage | null): boolean {
  if (!store) return false;
  try {
    if (typeof store.length !== 'number') return false;
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && key.startsWith('firebase:authUser:')) {
        return true;
      }
    }
  } catch {
    // Ignore storage iteration errors
  }
  return false;
}

function readSavedAuthHint(): boolean {
  const local = getSafeStorage('localStorage');
  const session = getSafeStorage('sessionStorage');
  try {
    if (hasFirebaseAuthKey(local) || hasFirebaseAuthKey(session)) {
      return true;
    }
    if (local?.getItem(AUTH_SESSION_HINT_KEY) === '1') return true;
    if (session?.getItem(AUTH_SESSION_HINT_KEY) === '1') return true;
  } catch {
    // Ignore storage read errors
  }
  return false;
}

function syncSavedAuthHintFromStorage(): void {
  const local = getSafeStorage('localStorage');
  const session = getSafeStorage('sessionStorage');
  try {
    if (hasFirebaseAuthKey(local)) {
      local?.setItem(AUTH_SESSION_HINT_KEY, '1');
      session?.setItem(AUTH_SESSION_HINT_KEY, '1');
    } else if (hasFirebaseAuthKey(session)) {
      local?.removeItem(AUTH_SESSION_HINT_KEY);
      session?.setItem(AUTH_SESSION_HINT_KEY, '1');
    } else {
      local?.setItem(AUTH_SESSION_HINT_KEY, '1');
      session?.setItem(AUTH_SESSION_HINT_KEY, '1');
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function writeSavedAuthHint(rememberSession = true): void {
  const local = getSafeStorage('localStorage');
  const session = getSafeStorage('sessionStorage');
  try {
    session?.setItem(AUTH_SESSION_HINT_KEY, '1');
    if (rememberSession) {
      local?.setItem(AUTH_SESSION_HINT_KEY, '1');
    } else {
      local?.removeItem(AUTH_SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function clearSavedAuthHint(): void {
  const local = getSafeStorage('localStorage');
  const session = getSafeStorage('sessionStorage');
  try {
    local?.removeItem(AUTH_SESSION_HINT_KEY);
    session?.removeItem(AUTH_SESSION_HINT_KEY);
  } catch {
    // Ignore storage errors
  }
}

let authServicePromise: Promise<typeof import('../services/authService')> | null =
  null;

function loadAuthService() {
  if (!authServicePromise) {
    authServicePromise = import('../services/authService');
  }
  return authServicePromise;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isFirebaseReady: boolean;
  signInEmail: (
    email: string,
    password: string,
    rememberSession?: boolean
  ) => Promise<void>;
  signUpEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    createDefaultWallet?: boolean;
  }) => Promise<void>;
  signInGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<string>;
  syncDisplayNameLocally?: (displayName: string) => void;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() =>
    isFirebaseConfigured ? readSavedAuthHint() : false
  );

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsubscribeAuth: (() => void) | null = null;
    let rafId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const startSubscription = () => {
      void loadAuthService().then((svc) => {
        if (cancelled) return;
        unsubscribeAuth = svc.subscribeFirebaseAuthState(async (firebaseUser) => {
          if (cancelled) return;
          if (!firebaseUser) {
            clearSavedAuthHint();
            setUser(null);
            setLoading(false);
            return;
          }

          syncSavedAuthHintFromStorage();
          // Bila alur login/registrasi eksplisit sedang berjalan, biarkan handler
          // eksplisit menyelesaikan updateProfile & ensureUserInitialized tanpa race.
          if (svc.isExplicitAuthFlowInProgress()) {
            return;
          }

          let resolvedProfile: UserProfile;
          try {
            resolvedProfile = await svc.ensureUserInitialized(firebaseUser, {
              createDefaultWallet: false,
            });
          } catch {
            resolvedProfile = {
              uid: firebaseUser.uid,
              displayName: (
                firebaseUser.displayName ||
                firebaseUser.email?.split('@')[0] ||
                'Pengguna Dompetin'
              ).slice(0, 120),
              email: firebaseUser.email || '',
              currency: 'IDR',
              authProvider:
                firebaseUser.providerData[0]?.providerId === 'google.com'
                  ? 'google.com'
                  : 'password',
              createdAt: new Date(),
            };
          }

          try {
            const { listPendingOfflineOps } = await import(
              '../services/offlineQueue'
            );
            const pending = await listPendingOfflineOps(firebaseUser.uid);
            for (const op of pending) {
              if (op.payload.kind === 'updateDisplayName') {
                resolvedProfile = {
                  ...resolvedProfile,
                  displayName: op.payload.displayName,
                };
              }
            }
          } catch {
            // Abaikan jika IndexedDB belum siap
          }

          if (!cancelled) {
            setUser(resolvedProfile);
            setLoading(false);
          }
        });
      });
    };

    if (readSavedAuthHint()) {
      startSubscription();
    } else if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      rafId = window.requestAnimationFrame(() => {
        timerId = setTimeout(startSubscription, 0);
      });
    } else {
      startSubscription();
    }

    return () => {
      cancelled = true;
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      unsubscribeAuth?.();
    };
  }, []);

  const signInEmail = useCallback(
    async (email: string, password: string, rememberSession = true) => {
      const svc = await loadAuthService();
      const profile = await svc.loginWithEmail(email, password, rememberSession);
      writeSavedAuthHint(rememberSession);
      setUser(profile);
      setLoading(false);
    },
    []
  );

  const signUpEmail = useCallback(
    async (params: {
      displayName: string;
      email: string;
      password: string;
      createDefaultWallet?: boolean;
    }) => {
      const svc = await loadAuthService();
      const profile = await svc.registerWithEmail(params);
      writeSavedAuthHint(true);
      setUser(profile);
      setLoading(false);
    },
    []
  );

  const signInGoogle = useCallback(async () => {
    const svc = await loadAuthService();
    const profile = await svc.loginWithGoogle();
    if (profile) {
      writeSavedAuthHint(true);
      setUser(profile);
      setLoading(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const svc = await loadAuthService();
    await svc.sendPasswordReset(email);
  }, []);

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<string> => {
      if (!user) {
        throw new Error('Silakan masuk terlebih dulu.');
      }
      const cleanName = displayName.trim();
      if (!cleanName) {
        throw new Error('Nama lengkap tidak boleh kosong.');
      }
      if (cleanName.length > 120) {
        throw new Error('Nama lengkap maksimal 120 karakter.');
      }

      const { enqueueOfflineOp, isOfflineNetworkError } = await import(
        '../services/offlineQueue'
      );

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await enqueueOfflineOp(user.uid, {
          kind: 'updateDisplayName',
          displayName: cleanName,
        });
        setUser((prev) =>
          prev ? { ...prev, displayName: cleanName } : prev
        );
        return cleanName;
      }

      try {
        const svc = await loadAuthService();
        const savedName = await svc.updateUserDisplayName(user.uid, cleanName);
        setUser((prev) =>
          prev ? { ...prev, displayName: savedName } : prev
        );
        return savedName;
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          await enqueueOfflineOp(user.uid, {
            kind: 'updateDisplayName',
            displayName: cleanName,
          });
          setUser((prev) =>
            prev ? { ...prev, displayName: cleanName } : prev
          );
          return cleanName;
        }
        throw err;
      }
    },
    [user]
  );

  const syncDisplayNameLocally = useCallback((displayName: string) => {
    setUser((prev) => (prev ? { ...prev, displayName } : prev));
  }, []);

  const signOutUser = useCallback(async () => {
    const currentUid = user?.uid;
    clearSavedAuthHint();
    setUser(null);
    // Tunggu siklus unmount AuthenticatedWorkspace agar seluruh listener
    // Firestore dilepas sebelum instance dihentikan & cache IndexedDB dihapus.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    const [{ clearOfflineQueue }, svc] = await Promise.all([
      import('../services/offlineQueue'),
      loadAuthService(),
    ]);
    await clearOfflineQueue(currentUid);
    await svc.logoutFirebaseUser();
  }, [user?.uid]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isFirebaseReady: isFirebaseConfigured,
      signInEmail,
      signUpEmail,
      signInGoogle,
      resetPassword,
      updateDisplayName,
      syncDisplayNameLocally,
      signOutUser,
    }),
    [
      user,
      loading,
      signInEmail,
      signUpEmail,
      signInGoogle,
      resetPassword,
      updateDisplayName,
      syncDisplayNameLocally,
      signOutUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipanggil di dalam AuthProvider.');
  }
  return ctx;
}
