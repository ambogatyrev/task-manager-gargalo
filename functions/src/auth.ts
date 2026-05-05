import { auth as adminAuth } from "firebase-admin";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onDocumentDeleted } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions";

// Idempotent: client calls this after first sign-in. Creates the user doc
// (if missing) and sets custom claims so that Firestore rules can authorize.
// First user is auto-promoted to admin + active; others start developer + pending.
export const onUserCreate = onCall(async (req) => {
  const uid = req.auth?.uid;
  const email = req.auth?.token.email as string | undefined;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required");

  const db = getFirestore();
  const ref = db.doc(`users/${uid}`);
  const existing = await ref.get();

  if (existing.exists) {
    // Re-sync claims in case they drifted.
    const data = existing.data()!;
    await adminAuth().setCustomUserClaims(uid, {
      role: data.role,
      status: data.status,
    });
    return { ok: true, role: data.role, status: data.status, bootstrapped: false };
  }

  const usersSnap = await db.collection("users").limit(1).get();
  const isFirst = usersSnap.empty;
  const role = isFirst ? "admin" : "developer";
  const status = isFirst ? "active" : "pending";

  await ref.set({
    email: email ?? null,
    displayName: email?.split("@")[0] ?? "",
    role,
    status,
    createdAt: FieldValue.serverTimestamp(),
  });

  await adminAuth().setCustomUserClaims(uid, { role, status });
  logger.info("Provisioned user", { uid, role, status });

  return { ok: true, role, status, bootstrapped: true };
});

export const onUserDelete = onDocumentDeleted("users/{uid}", async (event) => {
  const uid = event.params.uid;
  try {
    await adminAuth().deleteUser(uid);
  } catch (err) {
    logger.warn("Could not delete auth user", { uid, err });
  }
});
