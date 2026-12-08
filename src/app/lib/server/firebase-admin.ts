import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getStorage } from "firebase-admin/storage";
import { firebaseConfig } from "@/firebase/config";
import { parseServiceAccountJson } from "@/app/lib/server/firebase-service-account";

let initialized = false;

function readServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw?.trim()) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured for this environment.");
  let serviceAccount;
  try {
    serviceAccount = parseServiceAccountJson(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid service account.";
    throw new Error(`FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed: ${message}`);
  }
  if (serviceAccount.project_id !== firebaseConfig.projectId) {
    throw new Error("Firebase service account project does not match the application project.");
  }
  return serviceAccount;
}

export function isAdminConfigured(): boolean {
  try {
    readServiceAccount();
    return true;
  } catch {
    return false;
  }
}

export function getAdminFirestore() {
  if (!initialized) {
    const serviceAccount = readServiceAccount();
    if (!getApps().length) {
      initializeApp({
        credential: cert({
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key,
        }),
      });
    }
    initialized = true;
  }
  return getFirestore();
}

export function getAdminMessaging() {
  getAdminFirestore();
  return getMessaging();
}

export function getAdminStorageBucket() {
  getAdminFirestore();
  return getStorage().bucket(firebaseConfig.storageBucket);
}
