import type { Timestamp } from "firebase/firestore";

export type Role = "owner" | "admin" | "developer" | "tester";
export type UserStatus = "pending" | "active";

export type TaskStatus = "waiting" | "in_progress" | "in_review" | "done";
export type Priority = "high" | "medium" | "low";
export type TaskSource = "manual" | "github" | "internal";
export type SprintStatus = "planned" | "active" | "completed";
export type TimeStatus = "running" | "paused" | "stopped";

export interface UserDoc {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  status: UserStatus;
  createdAt?: Timestamp;
}

export interface Sprint {
  id: string;
  name: string;
  goal: string;
  startDate: Timestamp;
  endDate: Timestamp;
  status: SprintStatus;
  createdBy: string;
  createdAt: Timestamp;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  deadline?: Timestamp | null;
  status: TaskStatus;
  source: TaskSource;
  assignee: string | null;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  estimatedTime: number; // minutes
  actualTime: number; // minutes (denormalized rollup)
  sprintId: string | null;
  externalId: string | null;
  externalSourceId: string | null;
  tags: string[];
}

export interface TimeEntry {
  id: string;
  taskId: string;
  userId: string;
  startedAt: Timestamp;
  pausedAt: Timestamp | null;
  resumedAt: Timestamp | null;
  stoppedAt: Timestamp | null;
  duration: number; // seconds, accumulated
  date: string; // YYYY-MM-DD
  status: TimeStatus;
}
