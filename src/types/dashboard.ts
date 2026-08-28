export type ProjectStatus = "Completed" | "In Progress" | "In Review" | "Planning" | "Overdue";
export type PriorityLevel = "Low" | "Medium" | "High" | "Urgent";
export type ActivityType = "project" | "task" | "file" | "comment" | "meeting";
export type UserStatus = "online" | "offline" | "busy" | "away";

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  email: string;
  avatarBg: string;
  initials: string;
  avatarUrl?: string;
  status: UserStatus;
  currentActivity: string;
  lastActive: string;
  completedTasks?: number;
}

export interface Project {
  id: string;
  name: string;
  category: string;
  status: ProjectStatus;
  progress: number;
  dueDate: string;
  iconBg: string;
  iconType: "code" | "mobile" | "layout" | "zap" | "layers" | "shield" | "sparkles";
  team: TeamMember[];
  description?: string;
  priority: PriorityLevel;
  budget?: string;
  createdAt?: string;
}

export interface Task {
  id: string;
  title: string;
  projectId: string;
  projectName: string;
  assignee: TeamMember;
  status: "Todo" | "In Progress" | "Done";
  priority: PriorityLevel;
  dueDate: string;
  completed: boolean;
}

export interface Activity {
  id: string;
  userId: string;
  userName: string;
  userAvatarBg: string;
  userInitials: string;
  action: string;
  target: string;
  timestamp: string;
  timeAgo: string;
  type: ActivityType;
}

export interface Reminder {
  id: string;
  title: string;
  time: string;
  date: string;
  type: "meeting" | "review" | "deadline" | "client";
  meetUrl?: string;
  isPrimary?: boolean;
  attendees?: TeamMember[];
  description?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  read: boolean;
  type: "task" | "comment" | "project" | "team" | "system";
  link?: string;
}

export interface KPIStat {
  id: string;
  label: string;
  value: string | number;
  change: string;
  changeText: string;
  trend: "up" | "down" | "neutral";
  isPrimary?: boolean;
  comparisonText?: string;
}

export interface TimeTrackerState {
  isRunning: boolean;
  seconds: number;
  activeProject: string;
  todayTrackedSeconds: number;
  weeklyGoalSeconds: number;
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
  projectsCount: number;
  tasksCompleted: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  type: "meeting" | "deadline" | "review" | "milestone";
  color: string;
  projectId?: string;
  attendees?: TeamMember[];
}

export interface AnalyticsDataPoint {
  day: string;
  completed: number;
  inProgress: number;
  pending: number;
  total: number;
  heightPercent?: number;
  isCurrent?: boolean;
}


