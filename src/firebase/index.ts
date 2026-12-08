'use client';

/**
 * @fileOverview Firebase Core Singleton Initialization.
 * Ensures a single instance of all services and sets up early persistence.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

let singletonApp: FirebaseApp | null = null;
let singletonAuth: Auth | null = null;
let singletonDb: Firestore | null = null;

export function initializeFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!singletonApp) {
    singletonApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    singletonAuth = getAuth(singletonApp);
    singletonDb = getFirestore(singletonApp);

    // Set persistence once globally on initialization
    if (typeof window !== 'undefined') {
      setPersistence(singletonAuth, browserLocalPersistence).catch((error) => {
        console.error('[Firebase] Persistence setup failure:', error);
      });
    }
  }

  return { 
    app: singletonApp, 
    auth: singletonAuth!, 
    db: singletonDb! 
  };
}

export * from './provider';
export * from './auth/use-user';
export * from './firestore/use-doc';
export * from './firestore/use-collection';
export * from './error-emitter';
export * from './errors';
