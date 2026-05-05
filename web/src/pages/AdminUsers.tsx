import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { Badge, Button, Card, Select } from "../components/ui";
import { fns } from "../firebase";
import { subscribeAllUsers } from "../lib/data";

const setUserRole = httpsCallable(fns, "setUserRole");
const approveUser = httpsCallable(fns, "approveUser");

const ROLES = ["owner", "admin", "developer", "tester"] as const;

export function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  useEffect(() => subscribeAllUsers(setUsers), []);

  return (
    <div className="space-y-4 max-w-4xl">
      <h1 className="text-xl font-semibold">Users</h1>
      <Card>
        <p className="text-sm text-slate-600 mb-3">
          Invite teammates by sharing the sign-in URL. They'll appear here as <em>pending</em> after first login. Approve and assign a role.
        </p>
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 text-left">
            <tr><th className="py-1">Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => (
              <tr key={u.uid}>
                <td className="py-2">{u.displayName || "—"}</td>
                <td>{u.email}</td>
                <td>
                  <Select
                    className="!h-8"
                    value={u.role}
                    onChange={async (e) => {
                      try { await setUserRole({ uid: u.uid, role: e.target.value }); }
                      catch (err: any) { alert(err.message); }
                    }}
                  >
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </Select>
                </td>
                <td>
                  <Badge className={u.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"}>
                    {u.status}
                  </Badge>
                </td>
                <td className="text-right">
                  {u.status !== "active" && (
                    <Button size="sm" onClick={async () => {
                      try { await approveUser({ uid: u.uid }); }
                      catch (err: any) { alert(err.message); }
                    }}>Approve</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
