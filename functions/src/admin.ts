import { auth as adminAuth } from "firebase-admin";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

const VALID_ROLES = ["owner", "admin", "developer", "tester"] as const;
type Role = (typeof VALID_ROLES)[number];

async function requireAdmin(uid: string | undefined) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required");
  const db = getFirestore();
  const snap = await db.doc(`users/${uid}`).get();
  const data = snap.data();
  if (!data || data.role !== "admin" || data.status !== "active") {
    throw new HttpsError("permission-denied", "Admin only");
  }
}

async function syncClaims(uid: string, role: Role, status: "active" | "pending") {
  await adminAuth().setCustomUserClaims(uid, { role, status });
}

export const setUserRole = onCall(async (req) => {
  await requireAdmin(req.auth?.uid);
  const { uid, role } = req.data ?? {};
  if (typeof uid !== "string" || !VALID_ROLES.includes(role)) {
    throw new HttpsError("invalid-argument", "uid + valid role required");
  }
  const db = getFirestore();
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "User not found");
  const status = (snap.data()?.status ?? "pending") as "active" | "pending";

  await ref.update({ role, updatedAt: FieldValue.serverTimestamp() });
  await syncClaims(uid, role, status);

  await db.collection("auditLogs").add({
    entityType: "user",
    entityId: uid,
    action: "role_changed",
    actorId: req.auth!.uid,
    after: { role },
    source: "manual",
    at: FieldValue.serverTimestamp(),
  });

  return { ok: true };
});

export const approveUser = onCall(async (req) => {
  await requireAdmin(req.auth?.uid);
  const { uid } = req.data ?? {};
  if (typeof uid !== "string") {
    throw new HttpsError("invalid-argument", "uid required");
  }
  const db = getFirestore();
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "User not found");
  const role = (snap.data()?.role ?? "developer") as Role;

  await ref.update({ status: "active", updatedAt: FieldValue.serverTimestamp() });
  await syncClaims(uid, role, "active");

  await db.collection("auditLogs").add({
    entityType: "user",
    entityId: uid,
    action: "approved",
    actorId: req.auth!.uid,
    source: "manual",
    at: FieldValue.serverTimestamp(),
  });

  return { ok: true };
});

export const listUsers = onCall(async (req) => {
  await requireAdmin(req.auth?.uid);
  const db = getFirestore();
  const snap = await db.collection("users").get();
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
});
