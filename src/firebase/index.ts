'use client';

/**
 * @fileOverview Firebase Core Singleton Initialization.
 * Ensures a single instance of all services and sets up early persistence.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

let singletonApp: FirebaseApp | null = null;
let singletonDb: Firestore | null = null;

export function initializeFirebase(): { app: FirebaseApp; db: Firestore } {
  if (!singletonApp) {
    singletonApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    singletonDb = getFirestore(singletonApp);
  }

  return { 
    app: singletonApp, 
    db: singletonDb! 
  };
}

export * from './provider';
export * from './auth/use-user';
export * from './firestore/use-doc';
export * from './firestore/use-collection';
export * from './error-emitter';
export * from './errors';
