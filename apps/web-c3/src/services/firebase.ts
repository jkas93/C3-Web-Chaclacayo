import { initializeApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from "firebase/app-check";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  ...(import.meta.env.VITE_FIREBASE_DATABASE_URL
    ? { databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL }
    : {}),
};

const app = initializeApp(firebaseConfig);

let appCheckInstance: AppCheck | null = null;
const appCheckSiteKey = (import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY as string | undefined)?.trim();
const appCheckProviderKind = (import.meta.env.VITE_FIREBASE_APP_CHECK_PROVIDER as string | undefined)?.trim()?.toLowerCase();

if (typeof window !== 'undefined' && appCheckSiteKey) {
  const debugToken = (import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN as string | undefined)?.trim();
  if (import.meta.env.DEV && debugToken) {
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      debugToken === 'true' ? true : debugToken;
  }
  const provider = appCheckProviderKind === 'v3'
    ? new ReCaptchaV3Provider(appCheckSiteKey)
    : new ReCaptchaEnterpriseProvider(appCheckSiteKey);
  appCheckInstance = initializeAppCheck(app, {
    provider,
    isTokenAutoRefreshEnabled: true,
  });
}

export const appCheck = appCheckInstance;
export const db = getFirestore(app);
export const auth = getAuth(app);
export const functions = getFunctions(app);
export const database = getDatabase(app);
