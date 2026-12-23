import type { CalendarEventType } from "@/types/database";

export type ProjectStatus = "Completed" | "In Progress" | "In Review" | "Planning" | "Overdue";
export type PriorityLevel = "Low" | "Medium" | "High" | "Urgent";
export type TaskStatus = "Todo" | "In Progress" | "Done";
export type ActivityType = "project" | "task" | "event" | "order";
export type UserStatus = "online" | "offline" | "busy" | "away";

export interface TeamMember {
  id: string;
  name: string;
  title: string;
  initials: string;
  avatarBg: string;
}

/** Work belongs to one project, one location, or the whole company (both null). */
export interface WorkScope {
  projectId: string | null;
  locationId: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  /** What the badge shows. "Overdue" comes from the due date and is never stored. */
  status: ProjectStatus;
  storedStatus: Exclude<ProjectStatus, "Overdue">;
  progress: number;
  dueDate: string | null;
  locationId: string | null;
  locationName: string | null;
  priority: PriorityLevel;
  budgetAmount: number | null;
  budgetCurrency: string | null;
  team: TeamMember[];
  createdBy: string | null;
  createdAt: string;
}

export interface Task extends WorkScope {
  id: string;
  title: string;
  description: string;
  /** Project name, location name, or "Whole company". */
  scopeName: string;
  assigneeId: string | null;
  assignee: TeamMember | null;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface CalendarEvent extends WorkScope {
  id: string;
  title: string;
  description: string;
  scopeName: string;
  type: CalendarEventType;
  startsAt: string;
  endsAt: string;
  meetingUrl: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface WorkspaceLocation {
  id: string;
  name: string;
  isActive: boolean;
}

export interface Activity {
  id: string;
  type: ActivityType;
  /** Null when the record does not say who did it. */
  actor: TeamMember | null;
  action: string;
  target: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  read: boolean;
  type: "task" | "event";
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  avatarBg: string;
  initials: string;
  avatarUrl?: string;
  bio: string;
  phone: string;
  department: string;
  location: string;
  timezone: string;
  joinDate: string;
  status: UserStatus;
}
