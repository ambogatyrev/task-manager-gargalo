import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { cn } from "../lib/utils";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/sprint", label: "Current Sprint" },
  { to: "/sprints", label: "Sprints" },
  { to: "/time", label: "Time" },
];

export function Layout() {
  const { user, role, logout } = useAuth();
  return (
    <div className="min-h-full">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 h-14 flex items-center gap-6">
          <div className="font-semibold tracking-tight">📋 Task Manager</div>
          <nav className="flex gap-1">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "px-3 py-1.5 rounded-lg text-sm",
                    isActive ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50"
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
            {(role === "admin") && (
              <NavLink
                to="/admin/users"
                className={({ isActive }) =>
                  cn(
                    "px-3 py-1.5 rounded-lg text-sm",
                    isActive ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50"
                  )
                }
              >
                Users
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-slate-500">{user?.email}</span>
            <span className="px-2 py-0.5 bg-slate-100 rounded text-xs">{role}</span>
            <button onClick={logout} className="text-slate-500 hover:text-slate-900">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
