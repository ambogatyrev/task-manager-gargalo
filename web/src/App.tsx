import { Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./auth/RequireAuth";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { CurrentSprint } from "./pages/CurrentSprint";
import { SprintsList } from "./pages/SprintsList";
import { TaskDetail } from "./pages/TaskDetail";
import { TimeLog } from "./pages/TimeLog";
import { AdminUsers } from "./pages/AdminUsers";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="sprint" element={<CurrentSprint />} />
        <Route path="sprints" element={<SprintsList />} />
        <Route path="tasks/:taskId" element={<TaskDetail />} />
        <Route path="time" element={<TimeLog />} />
        <Route
          path="admin/users"
          element={
            <RequireAuth roles={["admin"]}>
              <AdminUsers />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
