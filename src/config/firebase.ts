import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from 'firebase/firestore';
import { app, auth, isFirebaseConfigured } from './firebaseAuth';

let db: Firestore | null = null;
let firestoreEmulatorConnected = false;

function createFirestoreInstance(): Firestore | null {
  if (!isFirebaseConfigured || !app) {
    return null;
  }

  let instance: Firestore;
  try {
    instance = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    instance = getFirestore(app);
  }

  if (
    import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true' &&
    !firestoreEmulatorConnected
  ) {
    connectFirestoreEmulator(instance, '127.0.0.1', 8080);
    firestoreEmulatorConnected = true;
  }

  return instance;
}

db = createFirestoreInstance();

/**
 * Menghentikan instance Firestore aktif, membersihkan persistentLocalCache
 * di IndexedDB beserta metadata sinkronisasi localStorage agar data pengguna
 * sebelumnya tidak tertinggal di browser bersama setelah signOut, lalu
 * menginisialisasi ulang instance Firestore untuk sesi berikutnya.
 */
export async function clearFirestoreLocalCache(): Promise<void> {
  const activeDb = db;
  if (!activeDb) {
    db = createFirestoreInstance();
    return;
  }

  db = null;
  try {
    await terminate(activeDb);
    firestoreEmulatorConnected = false;
    await clearIndexedDbPersistence(activeDb);
  } catch {
    // Abaikan bila tab lain masih memegang kunci IndexedDB aktif
  } finally {
    if (typeof window !== 'undefined') {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith('firestore_')) {
            keysToRemove.push(key);
          }
        }
        for (const key of keysToRemove) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Abaikan pembatasan akses storage browser
      }
    }
    db = createFirestoreInstance();
  }
}

export { app, auth, db, isFirebaseConfigured };
