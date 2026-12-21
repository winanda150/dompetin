import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { app, auth, isFirebaseConfigured } from './firebaseAuth';

let db: Firestore | null = null;
let firestoreEmulatorConnected = false;

if (isFirebaseConfigured && app) {
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  if (
    import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true' &&
    !firestoreEmulatorConnected
  ) {
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    firestoreEmulatorConnected = true;
  }
}

export { app, auth, db, isFirebaseConfigured };
