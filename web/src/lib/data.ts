import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  addDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
  getDocs,
  onSnapshot,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, fns } from "../firebase";
import type { Sprint, Task, TaskStatus, TimeEntry, Priority } from "../types";
import { todayKey } from "./utils";

// ---- Sprints ----
export async function createSprint(input: {
  name: string;
  goal: string;
  startDate: Date;
  endDate: Date;
  uid: string;
}) {
  return addDoc(collection(db, "sprints"), {
    name: input.name,
    goal: input.goal,
    startDate: Timestamp.fromDate(input.startDate),
    endDate: Timestamp.fromDate(input.endDate),
    status: "active",
    createdBy: input.uid,
    createdAt: serverTimestamp(),
  });
}

export function subscribeSprints(cb: (s: Sprint[]) => void) {
  const q = query(collection(db, "sprints"), orderBy("startDate", "desc"));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
  });
}

export function subscribeActiveSprint(cb: (s: Sprint | null) => void) {
  const q = query(
    collection(db, "sprints"),
    where("status", "==", "active"),
    orderBy("startDate", "desc"),
    limit(1)
  );
  return onSnapshot(q, (snap) => {
    cb(snap.empty ? null : ({ id: snap.docs[0].id, ...(snap.docs[0].data() as any) }));
  });
}

export async function setSprintStatus(sprintId: string, status: Sprint["status"]) {
  await updateDoc(doc(db, `sprints/${sprintId}`), { status });
}

// ---- Tasks ----
export async function createTask(input: {
  title: string;
  description: string;
  priority: Priority;
  estimatedTime: number;
  sprintId: string | null;
  assignee: string | null;
  deadline: Date | null;
  uid: string;
}) {
  return addDoc(collection(db, "tasks"), {
    title: input.title,
    description: input.description,
    priority: input.priority,
    deadline: input.deadline ? Timestamp.fromDate(input.deadline) : null,
    status: "waiting",
    source: "manual",
    assignee: input.assignee,
    createdBy: input.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    estimatedTime: input.estimatedTime,
    actualTime: 0,
    sprintId: input.sprintId,
    externalId: null,
    externalSourceId: null,
    tags: [],
  });
}

export function subscribeSprintTasks(sprintId: string, cb: (t: Task[]) => void) {
  const q = query(collection(db, "tasks"), where("sprintId", "==", sprintId));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as Task[];
    list.sort((a, b) => {
      const at = (a.createdAt as any)?.toMillis?.() ?? 0;
      const bt = (b.createdAt as any)?.toMillis?.() ?? 0;
      return bt - at;
    });
    cb(list);
  });
}

export function subscribeTask(taskId: string, cb: (t: Task | null) => void) {
  return onSnapshot(doc(db, `tasks/${taskId}`), (snap) =>
    cb(snap.exists() ? ({ id: snap.id, ...(snap.data() as any) } as Task) : null)
  );
}

export async function updateTaskFields(taskId: string, fields: Partial<Task>) {
  await updateDoc(doc(db, `tasks/${taskId}`), {
    ...fields,
    updatedAt: serverTimestamp(),
  } as any);
}

const transitionFn = httpsCallable(fns, "transitionTask");
export async function transitionTaskStatus(taskId: string, to: TaskStatus) {
  await transitionFn({ taskId, to });
}

// ---- Time entries ----
export function subscribeRunningEntry(uid: string, cb: (e: TimeEntry | null) => void) {
  const q = query(
    collection(db, "timeEntries"),
    where("userId", "==", uid),
    where("status", "in", ["running", "paused"]),
    limit(1)
  );
  return onSnapshot(q, (snap) =>
    cb(snap.empty ? null : ({ id: snap.docs[0].id, ...(snap.docs[0].data() as any) }))
  );
}

export function subscribeTaskTimeEntries(taskId: string, cb: (e: TimeEntry[]) => void) {
  const q = query(collection(db, "timeEntries"), where("taskId", "==", taskId));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as TimeEntry[];
    list.sort((a, b) => {
      const at = (a.startedAt as any)?.toMillis?.() ?? 0;
      const bt = (b.startedAt as any)?.toMillis?.() ?? 0;
      return bt - at;
    });
    cb(list);
  });
}

export function subscribeUserTimeEntries(
  uid: string,
  fromDate: string,
  cb: (e: TimeEntry[]) => void
) {
  const q = query(
    collection(db, "timeEntries"),
    where("userId", "==", uid),
    where("date", ">=", fromDate)
  );
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as TimeEntry[];
    list.sort((a, b) => (a.date < b.date ? 1 : -1));
    cb(list);
  });
}

export async function startTimer(taskId: string, uid: string) {
  // Stop any other running/paused entry first.
  const open = await getDocs(
    query(
      collection(db, "timeEntries"),
      where("userId", "==", uid),
      where("status", "in", ["running", "paused"])
    )
  );
  for (const d of open.docs) {
    await stopTimerEntry(d.id, d.data() as TimeEntry);
  }
  return addDoc(collection(db, "timeEntries"), {
    taskId,
    userId: uid,
    startedAt: serverTimestamp(),
    pausedAt: null,
    resumedAt: null,
    stoppedAt: null,
    duration: 0,
    date: todayKey(),
    status: "running",
  });
}

export async function pauseTimer(entryId: string, current: TimeEntry) {
  // Compute new duration since last resumedAt or startedAt.
  const ref = doc(db, `timeEntries/${entryId}`);
  const lastTick = (current.resumedAt ?? current.startedAt) as any;
  const lastMs = lastTick?.toMillis?.() ?? Date.now();
  const addSec = Math.max(0, Math.floor((Date.now() - lastMs) / 1000));
  await updateDoc(ref, {
    pausedAt: serverTimestamp(),
    duration: (current.duration ?? 0) + addSec,
    status: "paused",
  });
}

export async function resumeTimer(entryId: string) {
  await updateDoc(doc(db, `timeEntries/${entryId}`), {
    resumedAt: serverTimestamp(),
    status: "running",
  });
}

export async function stopTimerEntry(entryId: string, current: TimeEntry) {
  const ref = doc(db, `timeEntries/${entryId}`);
  let total = current.duration ?? 0;
  if (current.status === "running") {
    const lastTick = (current.resumedAt ?? current.startedAt) as any;
    const lastMs = lastTick?.toMillis?.() ?? Date.now();
    total += Math.max(0, Math.floor((Date.now() - lastMs) / 1000));
  }
  await updateDoc(ref, {
    stoppedAt: serverTimestamp(),
    duration: total,
    status: "stopped",
  });
  // actualTime on the task is computed on read by summing all timeEntries.
}

// ---- Users ----
export function subscribeAllUsers(cb: (u: any[]) => void) {
  const q = query(collection(db, "users"));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() })));
  });
}
