import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'mock-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'medivault-dev.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'medivault-dev',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'medivault-dev.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789012',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:123456789012:web:abcdef123456',
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, import.meta.env.VITE_FUNCTIONS_REGION || 'asia-south1');

// Connect to Local Firebase Emulator Suite
const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';
const emulatorHost = import.meta.env.VITE_EMULATOR_HOST || 'localhost';

if (useEmulators && typeof window !== 'undefined') {
  const hasEmulatorsConnected = (window as unknown as { __FIREBASE_EMULATORS_CONNECTED__?: boolean }).__FIREBASE_EMULATORS_CONNECTED__;

  if (!hasEmulatorsConnected) {
    try {
      const authPort = Number(import.meta.env.VITE_AUTH_EMULATOR_PORT) || 9099;
      const firestorePort = Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT) || 8080;
      const functionsPort = Number(import.meta.env.VITE_FUNCTIONS_EMULATOR_PORT) || 5001;
      const storagePort = Number(import.meta.env.VITE_STORAGE_EMULATOR_PORT) || 9199;

      connectAuthEmulator(auth, `http://${emulatorHost}:${authPort}`, { disableWarnings: true });
      connectFirestoreEmulator(db, emulatorHost, firestorePort);
      connectFunctionsEmulator(functions, emulatorHost, functionsPort);
      connectStorageEmulator(storage, emulatorHost, storagePort);

      (window as unknown as { __FIREBASE_EMULATORS_CONNECTED__?: boolean }).__FIREBASE_EMULATORS_CONNECTED__ = true;
    } catch {
      // In development HMR, emulators might already be attached
    }
  }
}
