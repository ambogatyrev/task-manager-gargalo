import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import type { Role } from "../types";

export function RequireAuth({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: Role[];
}) {
  const { user, role, status, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc }} />;
  if (status === "pending")
    return (
      <div className="max-w-md mx-auto mt-20 p-6 bg-white rounded-xl shadow-sm border">
        <h2 className="text-lg font-semibold mb-2">Awaiting approval</h2>
        <p className="text-slate-600 text-sm">
          Your account is pending admin approval. Please check back later.
        </p>
      </div>
    );
  if (roles && role && !roles.includes(role))
    return <div className="p-8 text-red-600">Access denied.</div>;
  return <>{children}</>;
}
