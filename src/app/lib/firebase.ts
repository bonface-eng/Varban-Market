import { initializeApp, getApps, getApp } from "firebase/app";
import { firebaseConfig } from "../../firebase/config";

/**
 * @fileOverview Firebase Initialization for Varban Markets.
 *
 * Provides the initialized Firebase app instance for use throughout the application.
 */

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export { app };
