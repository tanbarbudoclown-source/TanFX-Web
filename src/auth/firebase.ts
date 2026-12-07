import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import config from './firebase-config.json';

const { apiKey, authDomain, projectId, appId, messagingSenderId, storageBucket } = config;
export const firebaseConfigured = Boolean(apiKey && authDomain && projectId && appId);

const app = firebaseConfigured
  ? (getApps().find((candidate) => candidate.name === 'tan-fx-access')
      ?? initializeApp({ apiKey, authDomain, projectId, appId, messagingSenderId, storageBucket }, 'tan-fx-access'))
  : null;

export const auth = app ? getAuth(app) : null;
let firestore = null;
if (app) {
  try {
    firestore = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    // Use the SDK default when persistent browser storage is unavailable.
    firestore = getFirestore(app);
  }
}
export const db = firestore;
