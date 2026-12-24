import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let firebaseReady = false;

export function isFirebaseConfigured() {
  return Boolean(process.env.FIREBASE_PROJECT_ID);
}

export async function verifyFirebaseToken(idToken) {
  if (!isFirebaseConfigured()) {
    return null;
  }

  if (getApps().length === 0) {
    initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID,
    });
  }

  return getAuth().verifyIdToken(idToken);
}
