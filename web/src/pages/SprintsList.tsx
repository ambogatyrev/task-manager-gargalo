import { useEffect, useState } from "react";
import { Badge, Button, Card, Input, Modal, Textarea } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { createSprint, setSprintStatus, subscribeSprints } from "../lib/data";
import type { Sprint } from "../types";

export function SprintsList() {
  const { user, role } = useAuth();
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => subscribeSprints(setSprints), []);

  const canEdit = role === "admin" || role === "owner";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Sprints</h1>
        {canEdit && <Button onClick={() => setOpen(true)}>+ New sprint</Button>}
      </div>
      <Card>
        {sprints.length === 0 ? (
          <p className="text-sm text-slate-500">No sprints yet.</p>
        ) : (
          <ul className="divide-y">
            {sprints.map((s) => (
              <li key={s.id} className="py-3 flex items-center gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{s.name}</span>
                    <Badge className={statusColor(s.status)}>{s.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{s.goal}</p>
                  <p className="text-xs text-slate-400">
                    {(s.startDate as any).toDate().toLocaleDateString()} → {(s.endDate as any).toDate().toLocaleDateString()}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex gap-2">
                    {s.status !== "active" && (
                      <Button size="sm" variant="secondary" onClick={() => setSprintStatus(s.id, "active")}>
                        Activate
                      </Button>
                    )}
                    {s.status !== "completed" && (
                      <Button size="sm" variant="secondary" onClick={() => setSprintStatus(s.id, "completed")}>
                        Complete
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <NewSprintModal
        open={open}
        onClose={() => setOpen(false)}
        uid={user!.uid}
      />
    </div>
  );
}

function statusColor(s: string) {
  if (s === "active") return "bg-blue-50 text-blue-700 border-blue-200";
  if (s === "completed") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

function NewSprintModal({ open, onClose, uid }: { open: boolean; onClose: () => void; uid: string }) {
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const today = new Date();
  const wkLater = new Date(); wkLater.setDate(wkLater.getDate() + 7);
  const [start, setStart] = useState(today.toISOString().slice(0, 10));
  const [end, setEnd] = useState(wkLater.toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createSprint({
        name, goal, uid,
        startDate: new Date(start),
        endDate: new Date(end),
      });
      setName(""); setGoal("");
      onClose();
    } catch (err: any) {
      alert(err.message);
    } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="New sprint">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-xs text-slate-600">Name</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="text-xs text-slate-600">Goal</label>
          <Textarea value={goal} onChange={(e) => setGoal(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-600">Start</label>
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          </div>
          <div>
            <label className="text-xs text-slate-600">End</label>
            <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} required />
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
