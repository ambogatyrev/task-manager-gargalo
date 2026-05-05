import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, Card, Select } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import {
  pauseTimer, resumeTimer, startTimer, stopTimerEntry,
  subscribeAllUsers, subscribeRunningEntry, subscribeTask, subscribeTaskTimeEntries,
  transitionTaskStatus, updateTaskFields,
} from "../lib/data";
import type { Task, TaskStatus, TimeEntry } from "../types";
import {
  fmtDuration, PRIORITY_COLORS, STATUS_COLORS, STATUS_LABELS,
} from "../lib/utils";

export function TaskDetail() {
  const { taskId } = useParams<{ taskId: string }>();
  const { user, role } = useAuth();
  const [task, setTask] = useState<Task | null>(null);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [running, setRunning] = useState<TimeEntry | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => taskId ? subscribeTask(taskId, setTask) : undefined, [taskId]);
  useEffect(() => taskId ? subscribeTaskTimeEntries(taskId, setEntries) : undefined, [taskId]);
  useEffect(() => user ? subscribeRunningEntry(user.uid, setRunning) : undefined, [user?.uid]);
  useEffect(() => subscribeAllUsers(setUsers), []);

  // Live tick when our timer is on this task.
  useEffect(() => {
    if (running?.taskId !== taskId || running?.status !== "running") return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [running?.id, running?.status, running?.taskId, taskId]);

  const totalSec = useMemo(() => {
    let total = entries.reduce((a, e) => a + (e.duration ?? 0), 0);
    if (running && running.taskId === taskId && running.status === "running") {
      const lastTick = (running.resumedAt ?? running.startedAt) as any;
      const lastMs = lastTick?.toMillis?.() ?? Date.now();
      total += Math.max(0, Math.floor((Date.now() - lastMs) / 1000));
    }
    return total;
  }, [entries, running, taskId, tick]);

  if (!task) return <Card><p className="text-slate-500">Loading…</p></Card>;

  const isMyRunning = running?.taskId === taskId;
  const canEdit = role === "admin" || role === "owner" || role === "tester" || task.assignee === user?.uid;
  const canTrack = task.assignee === user?.uid || role === "admin" || role === "owner" || role === "developer";
  const assignee = users.find((u) => u.uid === task.assignee);
  const creator = users.find((u) => u.uid === task.createdBy);

  async function changeStatus(s: TaskStatus) {
    try { await transitionTaskStatus(task!.id, s); }
    catch (e: any) { alert(e.message); }
  }

  async function changeAssignee(uid: string) {
    await updateTaskFields(task!.id, { assignee: uid || null } as any);
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <Link to="/sprint" className="text-sm text-slate-500 hover:text-slate-900">← Back to sprint</Link>
      <Card>
        <div className="flex items-start gap-3">
          <Badge className={PRIORITY_COLORS[task.priority]}>{task.priority}</Badge>
          <Badge className={STATUS_COLORS[task.status]}>{STATUS_LABELS[task.status]}</Badge>
          <Badge className="bg-slate-100 text-slate-700 border-slate-200">{task.source}</Badge>
        </div>
        <h1 className="text-2xl font-semibold mt-3">{task.title}</h1>
        {task.description && <p className="text-sm text-slate-700 mt-2 whitespace-pre-wrap">{task.description}</p>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5 text-sm">
          <Field label="Status">
            {canEdit ? (
              <Select value={task.status} onChange={(e) => changeStatus(e.target.value as TaskStatus)}>
                <option value="waiting">Waiting</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="done">Done</option>
              </Select>
            ) : STATUS_LABELS[task.status]}
          </Field>
          <Field label="Assignee">
            {canEdit ? (
              <Select value={task.assignee ?? ""} onChange={(e) => changeAssignee(e.target.value)}>
                <option value="">Unassigned</option>
                {users.filter((u: any) => u.status === "active").map((u: any) => (
                  <option key={u.uid} value={u.uid}>{u.displayName || u.email}</option>
                ))}
              </Select>
            ) : (assignee?.displayName ?? "Unassigned")}
          </Field>
          <Field label="Estimated">
            <span>{fmtDuration((task.estimatedTime ?? 0) * 60)}</span>
          </Field>
          <Field label="Logged">
            <span className="font-semibold">{fmtDuration(totalSec)}</span>
          </Field>
        </div>

        <div className="text-xs text-slate-500 mt-4">
          Created by {creator?.displayName ?? creator?.email ?? "—"} ·
          {task.createdAt && " " + (task.createdAt as any).toDate?.().toLocaleString()}
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold mb-3">Time tracker</h3>
        {!canTrack ? (
          <p className="text-sm text-slate-500">Not assigned.</p>
        ) : (
          <div className="flex items-center gap-2">
            {!isMyRunning && (
              <Button onClick={() => startTimer(task.id, user!.uid)}>▶ Start</Button>
            )}
            {isMyRunning && running?.status === "running" && (
              <Button variant="secondary" onClick={() => pauseTimer(running.id, running)}>⏸ Pause</Button>
            )}
            {isMyRunning && running?.status === "paused" && (
              <Button onClick={() => resumeTimer(running!.id)}>▶ Resume</Button>
            )}
            {isMyRunning && running && (
              <Button variant="danger" onClick={() => stopTimerEntry(running.id, running)}>⏹ Stop</Button>
            )}
            {isMyRunning && running && (
              <span className="ml-2 text-sm text-slate-600">
                {running.status === "running" ? "Running" : "Paused"}
              </span>
            )}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="font-semibold mb-2">Time entries</h3>
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">No entries yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {entries.map((e) => {
              const u = users.find((x) => x.uid === e.userId);
              return (
                <li key={e.id} className="py-2 flex items-center gap-2">
                  <span className="text-slate-500 w-28">{e.date}</span>
                  <span className="flex-1">{u?.displayName ?? u?.email ?? e.userId}</span>
                  <Badge className="bg-slate-100 text-slate-700 border-slate-200">{e.status}</Badge>
                  <span className="font-mono">{fmtDuration(e.duration ?? 0)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}
