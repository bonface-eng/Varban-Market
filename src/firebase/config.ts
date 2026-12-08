const PUBLIC_FIREBASE_FALLBACKS = {
  NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaSyC9XLWHL73NMtkpyHyoHgHdJy1_Ou6fxIc',
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'studio-4710165847-c7c96.firebaseapp.com',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'studio-4710165847-c7c96',
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'studio-4710165847-c7c96.firebasestorage.app',
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '861002428467',
  NEXT_PUBLIC_FIREBASE_APP_ID: '1:861002428467:web:07b9d5d465596859be7346',
} as const;

const resolvePublicEnv = (
  name: keyof typeof PUBLIC_FIREBASE_FALLBACKS,
  value: string | undefined
): string => {
  const resolved = value || PUBLIC_FIREBASE_FALLBACKS[name];
  if (!resolved) {
    throw new Error(`Missing required Firebase configuration: ${name}`);
  }
  return resolved;
};

export const firebaseConfig = {
  apiKey: resolvePublicEnv(
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  ),
  authDomain: resolvePublicEnv(
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
  ),
  projectId: resolvePublicEnv(
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  ),
  storageBucket: resolvePublicEnv(
    'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
  ),
  messagingSenderId: resolvePublicEnv(
    'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
  ),
  appId: resolvePublicEnv(
    'NEXT_PUBLIC_FIREBASE_APP_ID',
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  ),
};
