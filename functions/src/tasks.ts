import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

const STATUSES = ["waiting", "in_progress", "in_review", "done"] as const;
type Status = (typeof STATUSES)[number];

// Allowed transitions. Manual override permitted for admin/owner from any → any.
const ALLOWED: Record<Status, Status[]> = {
  waiting: ["in_progress", "in_review", "done"],
  in_progress: ["waiting", "in_review", "done"],
  in_review: ["in_progress", "done", "waiting"],
  done: ["in_progress", "waiting"],
};

// Transitions tasks with audit logging. Use this from the client when changing
// status; direct Firestore writes still work via rules but bypass audit.
export const transitionTask = onCall(async (req) => {
  const uid = req.auth?.uid;
  const claims = req.auth?.token as { role?: string; status?: string } | undefined;
  if (!uid || claims?.status !== "active") {
    throw new HttpsError("unauthenticated", "Sign in required");
  }
  const role = claims?.role;
  const { taskId, to } = req.data ?? {};
  if (typeof taskId !== "string" || !STATUSES.includes(to)) {
    throw new HttpsError("invalid-argument", "taskId + valid status required");
  }

  const db = getFirestore();
  const ref = db.doc(`tasks/${taskId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Task not found");

  const data = snap.data()!;
  const from = data.status as Status;
  const isPrivileged = role === "admin" || role === "owner";
  const isAssignee = data.assignee === uid;

  if (!isPrivileged && !isAssignee && role !== "tester") {
    throw new HttpsError("permission-denied", "Cannot edit this task");
  }
  if (!isPrivileged && !ALLOWED[from]?.includes(to)) {
    throw new HttpsError("failed-precondition", `Cannot move ${from} → ${to}`);
  }

  await ref.update({
    status: to,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await db.collection("auditLogs").add({
    entityType: "task",
    entityId: taskId,
    action: "status_changed",
    actorId: uid,
    before: { status: from },
    after: { status: to },
    source: "manual",
    at: FieldValue.serverTimestamp(),
  });

  return { ok: true };
});
