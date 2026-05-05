import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, Input, Modal, Select, Textarea } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import {
  createTask,
  subscribeActiveSprint,
  subscribeAllUsers,
  subscribeSprintTasks,
  transitionTaskStatus,
} from "../lib/data";
import type { Sprint, Task, TaskStatus } from "../types";
import { PRIORITY_COLORS, STATUS_LABELS } from "../lib/utils";

const COLUMNS: TaskStatus[] = ["waiting", "in_progress", "in_review", "done"];

export function CurrentSprint() {
  const { user, role } = useAuth();
  const [sprint, setSprint] = useState<Sprint | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => subscribeActiveSprint(setSprint), []);
  useEffect(() => {
    if (!sprint) return setTasks([]);
    return subscribeSprintTasks(sprint.id, setTasks);
  }, [sprint?.id]);
  useEffect(() => subscribeAllUsers(setUsers), []);

  const grouped = useMemo(() => {
    const g: Record<TaskStatus, Task[]> = {
      waiting: [], in_progress: [], in_review: [], done: [],
    };
    for (const t of tasks) g[t.status]?.push(t);
    return g;
  }, [tasks]);

  const canCreate = !!role; // any active role can create

  if (!sprint) {
    return (
      <Card>
        <p className="text-slate-600">
          No active sprint yet. Go to <Link to="/sprints" className="text-blue-600">Sprints</Link> to create one.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{sprint.name}</h1>
          <p className="text-sm text-slate-500">{sprint.goal}</p>
        </div>
        {canCreate && <Button onClick={() => setOpen(true)}>+ New task</Button>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {COLUMNS.map((col) => (
          <div key={col} className="bg-slate-100/60 rounded-xl p-3 min-h-[200px]">
            <div className="flex items-center justify-between mb-2 px-1">
              <h3 className="font-medium text-sm">{STATUS_LABELS[col]}</h3>
              <span className="text-xs text-slate-500">{grouped[col].length}</span>
            </div>
            <div className="space-y-2">
              {grouped[col].map((t) => (
                <TaskCard key={t.id} task={t} users={users} canMove={canMove(t, role, user?.uid)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <NewTaskModal
        open={open}
        onClose={() => setOpen(false)}
        sprintId={sprint.id}
        users={users}
        uid={user!.uid}
      />
    </div>
  );
}

function canMove(t: Task, role: string | null, uid: string | undefined) {
  if (!role) return false;
  if (role === "admin" || role === "owner" || role === "tester") return true;
  return t.assignee === uid;
}

function TaskCard({ task, users, canMove }: { task: Task; users: any[]; canMove: boolean }) {
  const assignee = users.find((u) => u.uid === task.assignee);
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-3 shadow-sm">
      <div className="flex items-start gap-2">
        <Badge className={PRIORITY_COLORS[task.priority]}>{task.priority}</Badge>
        {task.deadline && (
          <span className="text-xs text-slate-500 ml-auto">
            ⏰ {(task.deadline as any).toDate().toLocaleDateString()}
          </span>
        )}
      </div>
      <Link to={`/tasks/${task.id}`} className="block font-medium text-sm mt-2 hover:underline">
        {task.title}
      </Link>
      {task.description && (
        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{task.description}</p>
      )}
      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-slate-500">
          {assignee?.displayName ?? assignee?.email ?? "Unassigned"}
        </span>
        {canMove && <StatusMenu task={task} />}
      </div>
    </div>
  );
}

function StatusMenu({ task }: { task: Task }) {
  return (
    <select
      className="text-xs border border-slate-200 rounded px-1 py-0.5 bg-white"
      value={task.status}
      onChange={async (e) => {
        try {
          await transitionTaskStatus(task.id, e.target.value as TaskStatus);
        } catch (err: any) {
          alert(err.message);
        }
      }}
    >
      {COLUMNS.map((s) => (
        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
      ))}
    </select>
  );
}

function NewTaskModal({
  open, onClose, sprintId, users, uid,
}: { open: boolean; onClose: () => void; sprintId: string; users: any[]; uid: string }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [priority, setPriority] = useState<"high"|"medium"|"low">("medium");
  const [estimated, setEstimated] = useState(60);
  const [assignee, setAssignee] = useState<string>("");
  const [deadline, setDeadline] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createTask({
        title, description: desc, priority,
        estimatedTime: Number(estimated) || 0,
        sprintId, uid,
        assignee: assignee || null,
        deadline: deadline ? new Date(deadline) : null,
      });
      setTitle(""); setDesc(""); setEstimated(60); setAssignee(""); setDeadline("");
      onClose();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New task">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-xs text-slate-600">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="text-xs text-slate-600">Description</label>
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-600">Priority</label>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </div>
          <div>
            <label className="text-xs text-slate-600">Estimate (min)</label>
            <Input type="number" min={0} value={estimated} onChange={(e) => setEstimated(+e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-600">Assignee</label>
            <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">Unassigned</option>
              {users.filter((u: any) => u.status === "active").map((u: any) => (
                <option key={u.uid} value={u.uid}>{u.displayName || u.email}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="text-xs text-slate-600">Deadline</label>
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create"}</Button>
        </div>
      </form>
    </Modal>
  );
}
