
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { FirebaseApp } from 'firebase/app';
import { Auth, getAuth, signInWithCustomToken, signOut } from 'firebase/auth';
import type { Session } from '@supabase/supabase-js';
import { Firestore } from 'firebase/firestore';
import { initializeFirebase } from './index';
import { createClient } from '@/lib/supabase/client';

interface FirebaseContextType {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
}

const FirebaseContext = createContext<FirebaseContextType>({
  app: null,
  auth: null,
  db: null,
});

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [services, setServices] = useState<FirebaseContextType>({
    app: null,
    auth: null,
    db: null,
  });

  useEffect(() => {
    const { app, db } = initializeFirebase();
    const auth = getAuth(app);
    setServices({ app, auth, db });

    const supabase = createClient();
    let active = true;
    let generation = 0;
    let requestedSessionKey: string | null | undefined;
    let syncQueue: Promise<void> = Promise.resolve();

    const syncFirebaseSession = (session: Session | null) => {
      const sessionKey = session ? `${session.user.id}:${session.access_token}` : null;
      if (sessionKey === requestedSessionKey) return syncQueue;
      requestedSessionKey = sessionKey;
      const requestGeneration = ++generation;

      const task = syncQueue.catch(() => undefined).then(async () => {
        if (!active || requestGeneration !== generation) return;

        if (!session) {
          if (auth.currentUser) await signOut(auth);
          return;
        }
        if (auth.currentUser?.uid === session.user.id) return;

        const response = await fetch('/api/auth/firebase-token', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: 'no-store',
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || typeof payload.customToken !== 'string') {
          throw new Error(payload.error || 'Firebase account session could not be initialized.');
        }
        if (!active || requestGeneration !== generation) return;

        await signInWithCustomToken(auth, payload.customToken);
        if (auth.currentUser?.uid !== session.user.id) {
          throw new Error('Firebase account session does not match the signed-in user.');
        }
      });

      syncQueue = task.catch((error) => {
        if (active && requestGeneration === generation) {
          requestedSessionKey = undefined;
          console.error('[Firebase session bridge]', error);
        }
      });
      return syncQueue;
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer network calls until Supabase has released its auth-state lock.
      window.setTimeout(() => { void syncFirebaseSession(session); }, 0);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      return syncFirebaseSession(data.session);
    }).catch((error) => {
      if (active) console.error('[Firebase session bridge] Could not read the Supabase session:', error);
    });

    return () => {
      active = false;
      generation += 1;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <FirebaseContext.Provider value={services}>
      {children}
    </FirebaseContext.Provider>
  );
}

export const useFirebase = () => useContext(FirebaseContext);
export const useAuth = () => useContext(FirebaseContext).auth;
export const useFirestore = () => useContext(FirebaseContext).db;
