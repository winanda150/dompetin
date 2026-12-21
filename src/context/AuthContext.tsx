import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../config/firebase';
import {
  ensureUserInitialized,
  loginWithEmail,
  loginWithGoogle,
  logoutFirebaseUser,
  registerWithEmail,
  sendPasswordReset,
} from '../services/authService';
import type { UserProfile } from '../types/finance';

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
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const profile = await ensureUserInitialized(firebaseUser, {
          createDefaultWallet: false,
        });
        setUser(profile);
      } catch {
        setUser({
          uid: firebaseUser.uid,
          displayName:
            firebaseUser.displayName ||
            firebaseUser.email?.split('@')[0] ||
            'Pengguna Dompetin',
          email: firebaseUser.email || '',
          currency: 'IDR',
          authProvider:
            firebaseUser.providerData[0]?.providerId === 'google.com'
              ? 'google.com'
              : 'password',
          createdAt: new Date(),
        });
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const signInEmail = useCallback(
    async (email: string, password: string, rememberSession = true) => {
      const profile = await loginWithEmail(email, password, rememberSession);
      setUser(profile);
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
      const profile = await registerWithEmail(params);
      setUser(profile);
    },
    []
  );

  const signInGoogle = useCallback(async () => {
    const profile = await loginWithGoogle();
    if (profile) {
      setUser(profile);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const signOutUser = useCallback(async () => {
    await logoutFirebaseUser();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isFirebaseReady: isFirebaseConfigured,
      signInEmail,
      signUpEmail,
      signInGoogle,
      resetPassword,
      signOutUser,
    }),
    [
      user,
      loading,
      signInEmail,
      signUpEmail,
      signInGoogle,
      resetPassword,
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
