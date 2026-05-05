import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { Card, Input } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { subscribeUserTimeEntries } from "../lib/data";
import type { TimeEntry } from "../types";
import { fmtDuration, todayKey } from "../lib/utils";

export function TimeLog() {
  const { user } = useAuth();
  const [from, setFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30); return todayKey(d);
  });
  const [to, setTo] = useState(() => todayKey());
  const [entries, setEntries] = useState<TimeEntry[]>([]);

  useEffect(() => {
    if (!user) return;
    return subscribeUserTimeEntries(user.uid, from, setEntries);
  }, [user?.uid, from]);

  const filtered = useMemo(
    () => entries.filter((e) => e.date >= from && e.date <= to),
    [entries, from, to]
  );

  const total = filtered.reduce((a, e) => a + (e.duration ?? 0), 0);

  const byDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of filtered) m.set(e.date, (m.get(e.date) ?? 0) + (e.duration ?? 0));
    return Array.from(m, ([date, sec]) => ({ date, hours: +(sec / 3600).toFixed(2) }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [filtered]);

  const byMonth = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of filtered) {
      const key = e.date.slice(0, 7);
      m.set(key, (m.get(key) ?? 0) + (e.duration ?? 0));
    }
    return Array.from(m, ([month, sec]) => ({ month, hours: +(sec / 3600).toFixed(2) }))
      .sort((a, b) => (a.month < b.month ? -1 : 1));
  }, [filtered]);

  return (
    <div className="space-y-4 max-w-5xl">
      <h1 className="text-xl font-semibold">My time</h1>
      <Card>
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-xs text-slate-600">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-slate-600">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="ml-auto">
            <div className="text-xs text-slate-500">Total</div>
            <div className="text-2xl font-semibold">{fmtDuration(total)}</div>
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold mb-2">By day</h3>
        <div className="h-56">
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
        <h3 className="font-semibold mb-2">By month</h3>
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={byMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" fontSize={11} stroke="#64748b" />
              <YAxis fontSize={11} stroke="#64748b" />
              <Tooltip />
              <Bar dataKey="hours" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold mb-2">Entries</h3>
        {filtered.length === 0 ? (
          <p className="text-sm text-slate-500">No entries in range.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 text-left">
              <tr><th className="py-1">Date</th><th>Task</th><th>Status</th><th className="text-right">Duration</th></tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td className="py-2">{e.date}</td>
                  <td><a className="text-blue-600 hover:underline" href={`/tasks/${e.taskId}`}>{e.taskId.slice(0,8)}…</a></td>
                  <td>{e.status}</td>
                  <td className="text-right font-mono">{fmtDuration(e.duration ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
