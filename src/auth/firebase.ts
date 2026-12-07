import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import config from './firebase-config.json';

const { apiKey, authDomain, projectId, appId, messagingSenderId, storageBucket } = config;
export const firebaseConfigured = Boolean(apiKey && authDomain && projectId && appId);

const app = firebaseConfigured
  ? (getApps().find((candidate) => candidate.name === 'tan-fx-access')
      ?? initializeApp({ apiKey, authDomain, projectId, appId, messagingSenderId, storageBucket }, 'tan-fx-access'))
  : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
