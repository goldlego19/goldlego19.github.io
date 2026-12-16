// Second Firebase app pointing at the Flask finance app's project.
// It runs alongside the dashboard's own app (firebase.ts) under its own name,
// so the two projects keep separate auth sessions and Firestore instances.
import { initializeApp, type FirebaseOptions } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
  type OAuthCredential,
} from "firebase/auth";

// Paste the web config of the expense-tracker-ed1c1 project here
// (Firebase console > Project settings > General > Your apps > Web app).
// It is the same object the Flask app's templates pass to initializeApp.
const financeConfig: FirebaseOptions = {
  apiKey: "AIzaSyAo3QA6aG5VJkl3R_7PHUCKR0HYmmifJes",
  authDomain: "expense-tracker-ed1c1.firebaseapp.com",
  projectId: "expense-tracker-ed1c1",
  storageBucket: "expense-tracker-ed1c1.firebasestorage.app",
  messagingSenderId: "320139983902",
  appId: "1:320139983902:web:d6294cc0f28c74124c020f"
};

export const isFinanceConfigured = Boolean(
  financeConfig.apiKey && financeConfig.appId,
);

const financeApp = isFinanceConfigured
  ? initializeApp(financeConfig, "finance")
  : null;

export const financeDb = financeApp ? getFirestore(financeApp) : null;
export const financeAuth = financeApp ? getAuth(financeApp) : null;

// Reuse the Google credential from the dashboard login so one popup
// signs the user into both projects.
export const signInFinance = async (credential: OAuthCredential | null) => {
  if (!financeAuth || !credential) return;
  try {
    await signInWithCredential(financeAuth, credential);
  } catch (err) {
    console.warn("Finance sign-in failed", err);
  }
};

// Direct sign-in to the finance project, used when reusing the dashboard's
// credential is rejected (the two projects have different OAuth clients).
// Firebase persists this session, so it is needed only once per browser.
export const connectFinance = async () => {
  if (!financeAuth) throw new Error("Finance app is not configured");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(financeAuth, provider);
};

export const signOutFinance = async () => {
  if (financeAuth) await signOut(financeAuth);
};
