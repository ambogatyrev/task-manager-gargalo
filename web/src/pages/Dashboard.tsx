import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { Card, Badge } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import {
  subscribeActiveSprint, subscribeSprintTasks, subscribeUserTimeEntries,
} from "../lib/data";
import type { Sprint, Task, TimeEntry } from "../types";
import { fmtDuration, PRIORITY_COLORS, STATUS_COLORS, STATUS_LABELS, todayKey } from "../lib/utils";

const PRIORITY_FILL: Record<string, string> = {
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#10b981",
};

export function Dashboard() {
  const { user } = useAuth();
  const [sprint, setSprint] = useState<Sprint | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [entries, setEntries] = useState<TimeEntry[]>([]);

  useEffect(() => subscribeActiveSprint(setSprint), []);
  useEffect(() => {
    if (!sprint) return setTasks([]);
    return subscribeSprintTasks(sprint.id, setTasks);
  }, [sprint?.id]);
  useEffect(() => {
    if (!user) return;
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return subscribeUserTimeEntries(user.uid, todayKeyOf(from), setEntries);
  }, [user?.uid]);

  const stats = useMemo(() => {
    const by = { waiting: 0, in_progress: 0, in_review: 0, done: 0 } as Record<string, number>;
    for (const t of tasks) by[t.status] = (by[t.status] ?? 0) + 1;
    return { total: tasks.length, ...by };
  }, [tasks]);

  const priorityData = useMemo(() => {
    const m = { high: 0, medium: 0, low: 0 } as Record<string, number>;
    for (const t of tasks) m[t.priority] = (m[t.priority] ?? 0) + 1;
    return Object.entries(m).map(([name, value]) => ({ name, value }));
  }, [tasks]);

  const totalSec = entries.reduce((a, e) => a + (e.duration ?? 0), 0);

  const byDay = useMemo(() => {
    const m = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      m.set(todayKeyOf(d), 0);
    }
    for (const e of entries) {
      if (m.has(e.date)) m.set(e.date, (m.get(e.date) ?? 0) + (e.duration ?? 0));
    }
    return Array.from(m, ([date, sec]) => ({ date: date.slice(5), hours: +(sec / 3600).toFixed(2) }));
  }, [entries]);

  const completedTasks = tasks.filter((t) => t.status === "done");

  const sprintProgress = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Sprint header */}
      <Card>
        {sprint ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-semibold">{sprint.name}</h2>
                <Badge className="bg-blue-50 text-blue-700 border-blue-200">{sprint.status}</Badge>
              </div>
              <p className="text-sm text-slate-600 mt-1">{sprint.goal}</p>
              <p className="text-xs text-slate-500 mt-1">
                {fmtTs(sprint.startDate)} → {fmtTs(sprint.endDate)}
              </p>
            </div>
            <div className="flex flex-col items-start md:items-end">
              <div className="text-sm text-slate-500">Progress</div>
              <div className="text-2xl font-semibold">{sprintProgress}%</div>
              <div className="w-48 h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${sprintProgress}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="text-slate-500 text-sm">
            No active sprint. <Link to="/sprints" className="text-blue-600">Create one →</Link>
          </div>
        )}
      </Card>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Kpi label="Total tasks" value={stats.total} tone="slate" />
        <Kpi label="Waiting" value={stats.waiting} tone="slate" />
        <Kpi label="In progress" value={stats.in_progress} tone="blue" />
        <Kpi label="In review" value={stats.in_review} tone="purple" />
        <Kpi label="Done" value={stats.done} tone="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">Time spent — last 14 days</h3>
            <div className="text-sm text-slate-500">Total: {fmtDuration(totalSec)}</div>
          </div>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={byDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" fontSize={11} stroke="#64748b" />
                <YAxis fontSize={11} stroke="#64748b" />
                <Tooltip />
                <Bar dataKey="hours" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold mb-2">Priority distribution</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={priorityData}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={80}
                  label={(d) => `${d.name}: ${d.value}`}
                >
                  {priorityData.map((d) => (
                    <Cell key={d.name} fill={PRIORITY_FILL[d.name] ?? "#94a3b8"} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <h3 className="font-semibold mb-3">Completed in this sprint</h3>
        {completedTasks.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing done yet.</p>
        ) : (
          <ul className="divide-y">
            {completedTasks.map((t) => (
              <li key={t.id} className="py-2 flex items-center gap-3">
                <Badge className={PRIORITY_COLORS[t.priority]}>{t.priority}</Badge>
                <Link to={`/tasks/${t.id}`} className="flex-1 hover:underline">{t.title}</Link>
                <Badge className={STATUS_COLORS[t.status]}>{STATUS_LABELS[t.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone: string }) {
  const toneCls: Record<string, string> = {
    slate: "text-slate-700",
    blue: "text-blue-700",
    purple: "text-purple-700",
    emerald: "text-emerald-700",
  };
  return (
    <Card className="text-center">
      <div className="text-xs text-slate-500 uppercase tracking-wide">{label}</div>
      <div className={`text-3xl font-semibold mt-1 ${toneCls[tone]}`}>{value}</div>
    </Card>
  );
}

function fmtTs(ts: any) {
  if (!ts?.toDate) return "";
  return ts.toDate().toLocaleDateString();
}

function todayKeyOf(d: Date) {
  return todayKey(d);
}
