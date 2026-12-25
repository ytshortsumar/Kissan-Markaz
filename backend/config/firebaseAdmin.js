import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function parseServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;

  try {
    const jsonText = raw.startsWith("{")
      ? raw
      : Buffer.from(raw, "base64").toString("utf8");
    return JSON.parse(jsonText);
  } catch (err) {
    console.error("Invalid FIREBASE_SERVICE_ACCOUNT_JSON:", err.message);
    return null;
  }
}

export function isFirebaseConfigured() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
  );
}

export function hasFirebaseAdminCredentials() {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim(),
  );
}

function ensureFirebaseApp() {
  if (getApps().length > 0) return;
  const serviceAccount = parseServiceAccount();
  if (serviceAccount) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id || process.env.FIREBASE_PROJECT_ID,
    });
    return;
  }
  initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID,
  });
}

export async function verifyFirebaseToken(idToken) {
  if (!isFirebaseConfigured()) {
    return null;
  }
  ensureFirebaseApp();
  return getAuth().verifyIdToken(idToken);
}

/**
 * Deletes a user from Firebase Authentication when service-account credentials are configured.
 */
export async function deleteFirebaseAuthUser({ uid, email } = {}) {
  if (!isFirebaseConfigured() || !hasFirebaseAdminCredentials()) {
    return { deleted: false, reason: "missing_service_account" };
  }

  try {
    ensureFirebaseApp();
    const auth = getAuth();
    let targetUid = uid;
    if (!targetUid && email) {
      const fbUser = await auth.getUserByEmail(email).catch(() => null);
      targetUid = fbUser?.uid;
    }
    if (!targetUid) {
      return { deleted: false, reason: "not_found_in_firebase" };
    }
    await auth.deleteUser(targetUid);
    return { deleted: true, uid: targetUid };
  } catch (err) {
    if (err?.code === "auth/user-not-found") {
      return { deleted: false, reason: "not_found_in_firebase" };
    }
    console.error("Firebase Auth delete user error:", err.message);
    return { deleted: false, reason: err.message };
  }
}
