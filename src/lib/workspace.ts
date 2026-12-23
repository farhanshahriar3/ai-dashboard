// Reads and writes for projects, tasks, calendar events and the dashboard.
// The database decides who may see or change a row; nothing here is a
// security check.
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { AVATAR_THEMES } from "@/lib/avatar-themes";
import { formatClock, formatDate, initialsOf, localDate, timeAgo } from "@/lib/utils";
import type {
  CalendarEventRow,
  DashboardSummary,
  DirectoryRow,
  ProjectRow,
  TaskPriorityValue,
  TaskRow,
  TaskStatusValue,
} from "@/types/database";
import type {
  Activity,
  CalendarEvent,
  NotificationItem,
  PriorityLevel,
  Project,
  Task,
  TaskStatus,
  TeamMember,
  WorkScope,
  WorkspaceLocation,
} from "@/types/dashboard";

/** One request returns at most this many rows. */
export const ROW_LIMIT = 1000;
/** Completed tasks older than this are not loaded. */
export const DONE_TASK_DAYS = 90;

const PROJECT_STATUS = {
  planning: "Planning",
  in_progress: "In Progress",
  in_review: "In Review",
  completed: "Completed",
} as const;
type StoredStatus = Project["storedStatus"];

const TASK_STATUS: Record<TaskStatusValue, TaskStatus> = {
  todo: "Todo",
  in_progress: "In Progress",
  done: "Done",
};

const PRIORITY: Record<TaskPriorityValue, PriorityLevel> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

function keyOf<K extends string>(labels: Record<K, string>, label: string): K {
  return (Object.keys(labels) as K[]).find((key) => labels[key] === label) as K;
}

export const PROJECT_STATUSES = Object.values(PROJECT_STATUS) as StoredStatus[];
export const TASK_STATUSES = Object.values(TASK_STATUS);
export const PRIORITIES = Object.values(PRIORITY).reverse();

export interface SaveResult {
  ok: boolean;
  error?: string;
  /** The main record was saved, but part of the change was not. */
  warning?: string;
}

export interface ProjectInput {
  name: string;
  description: string;
  status: StoredStatus;
  priority: PriorityLevel;
  progress: number;
  dueDate: string;
  budget: string;
  locationId: string | null;
  memberIds: string[];
}

export interface TaskInput extends WorkScope {
  title: string;
  description: string;
  status: TaskStatus;
  priority: PriorityLevel;
  assigneeId: string | null;
  dueDate: string;
}

export interface EventInput extends WorkScope {
  title: string;
  description: string;
  type: CalendarEvent["type"];
  startsAt: string;
  endsAt: string;
  meetingUrl: string;
}

export interface WorkspaceData {
  projects: Project[];
  tasks: Task[];
  team: TeamMember[];
  locations: WorkspaceLocation[];
  upcomingEvents: CalendarEvent[];
  activities: Activity[];
  summary: DashboardSummary | null;
  /** True when a list reached ROW_LIMIT, so counts may be too low. */
  truncated: boolean;
}

export const EMPTY_WORKSPACE: WorkspaceData = {
  projects: [],
  tasks: [],
  team: [],
  locations: [],
  upcomingEvents: [],
  activities: [],
  summary: null,
  truncated: false,
};

/** Turns a database error into something a user can act on. */
export function describeError(error: PostgrestError): string {
  if (error.message.includes("row-level security") || error.message.startsWith("permission denied")) {
    return "You do not have permission to do that.";
  }
  if (error.message.includes("time_order")) return "The end must be after the start.";
  if (error.message.includes("meeting_url")) return "The meeting link must start with https://.";
  if (error.message.includes("violates")) return "Some of these details are not valid. Check the form and try again.";
  return error.message;
}

function toMember(row: DirectoryRow): TeamMember {
  const name = row.full_name || "Unnamed member";
  // Always the same colour for the same person.
  const hash = Array.from(row.user_id).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return {
    id: row.user_id,
    name,
    title: row.job_title || "",
    initials: initialsOf(name),
    avatarBg: AVATAR_THEMES[hash % AVATAR_THEMES.length].value,
  };
}

function toProject(row: ProjectRow, team: TeamMember[], locations: WorkspaceLocation[]): Project {
  const storedStatus = PROJECT_STATUS[row.status as keyof typeof PROJECT_STATUS] || "In Progress";
  const overdue = storedStatus !== "Completed" && row.due_date !== null && row.due_date < localDate();
  return {
    id: row.id,
    name: row.name,
    description: row.description || "",
    status: overdue ? "Overdue" : storedStatus,
    storedStatus,
    progress: row.progress,
    dueDate: row.due_date,
    locationId: row.location_id,
    locationName: locations.find((l) => l.id === row.location_id)?.name || null,
    priority: PRIORITY[row.priority as TaskPriorityValue] || "Medium",
    budgetAmount: row.budget_amount === null ? null : Number(row.budget_amount),
    budgetCurrency: row.budget_currency,
    team,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

type Named = { id: string; name: string }[];

function scopeName(row: { project_id: string | null; location_id: string | null }, projects: Named, locations: Named) {
  if (row.project_id) return projects.find((p) => p.id === row.project_id)?.name || "Project";
  if (row.location_id) return locations.find((l) => l.id === row.location_id)?.name || "Location";
  return "Whole company";
}

function toTask(row: TaskRow, projects: Named, locations: Named, team: TeamMember[]): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    projectId: row.project_id,
    locationId: row.location_id,
    scopeName: scopeName(row, projects, locations),
    assigneeId: row.assignee_id,
    assignee: team.find((m) => m.id === row.assignee_id) || null,
    status: TASK_STATUS[row.status],
    priority: PRIORITY[row.priority],
    dueDate: row.due_date,
    completed: row.status === "done",
    completedAt: row.completed_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function toEvent(row: CalendarEventRow, projects: Named, locations: Named): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    projectId: row.project_id,
    locationId: row.location_id,
    scopeName: scopeName(row, projects, locations),
    type: row.event_type,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    meetingUrl: row.meeting_url,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export async function loadWorkspace(supabase: SupabaseClient, companyId: string): Promise<WorkspaceData> {
  const doneSince = new Date(Date.now() - DONE_TASK_DAYS * 86_400_000).toISOString();
  const of = (table: string, columns = "*") => supabase.from(table).select(columns).eq("company_id", companyId);

  const [projects, members, openTasks, doneTasks, events, locations, directory, summary, orders] = await Promise.all([
    of("projects").order("created_at", { ascending: false }).limit(ROW_LIMIT),
    of("project_members", "project_id, user_id").limit(ROW_LIMIT),
    of("tasks")
      .neq("status", "done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(ROW_LIMIT),
    of("tasks").gte("completed_at", doneSince).order("completed_at", { ascending: false }).limit(ROW_LIMIT),
    of("calendar_events").gte("ends_at", new Date().toISOString()).order("starts_at").limit(20),
    of("locations", "id, name, is_active").order("name").limit(ROW_LIMIT),
    supabase.rpc("get_company_directory", { p_company_id: companyId }),
    supabase.rpc("get_dashboard_summary", { p_company_id: companyId, p_days: 30 }),
    // Empty for members who may not read orders.
    of("orders", "id, order_number, created_at").order("created_at", { ascending: false }).limit(5),
  ]);

  const responses = [projects, members, openTasks, doneTasks, events, locations, directory, summary, orders];
  const failed = responses.find((response) => response.error);
  if (failed?.error) throw new Error(describeError(failed.error));

  const team = ((directory.data || []) as DirectoryRow[]).map(toMember);
  const places = ((locations.data || []) as unknown as { id: string; name: string; is_active: boolean }[]).map(
    (row) => ({ id: row.id, name: row.name, isActive: row.is_active })
  );
  const memberships = (members.data || []) as unknown as { project_id: string; user_id: string }[];
  const projectList = ((projects.data || []) as unknown as ProjectRow[]).map((row) =>
    toProject(
      row,
      team.filter((m) => memberships.some((pm) => pm.project_id === row.id && pm.user_id === m.id)),
      places
    )
  );
  const taskList = ([...(openTasks.data || []), ...(doneTasks.data || [])] as unknown as TaskRow[]).map((row) =>
    toTask(row, projectList, places, team)
  );
  const upcomingEvents = ((events.data || []) as unknown as CalendarEventRow[]).map((row) =>
    toEvent(row, projectList, places)
  );
  const recentOrders = (orders.data || []) as unknown as { id: string; order_number: string; created_at: string }[];

  return {
    projects: projectList,
    tasks: taskList,
    team,
    locations: places,
    upcomingEvents,
    activities: buildActivities(projectList, taskList, upcomingEvents, recentOrders, team),
    summary: summary.data as DashboardSummary,
    truncated: [projects, members, openTasks, doneTasks, locations].some(
      (response) => (response.data || []).length >= ROW_LIMIT
    ),
  };
}

/** Events that touch the period, for the calendar page. */
export async function loadEvents(
  supabase: SupabaseClient,
  companyId: string,
  from: Date,
  to: Date,
  workspace: Pick<WorkspaceData, "projects" | "locations">
): Promise<CalendarEvent[]> {
  const { data, error } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("company_id", companyId)
    .lt("starts_at", to.toISOString())
    .gte("ends_at", from.toISOString())
    .order("starts_at")
    .limit(ROW_LIMIT);
  if (error) throw new Error(describeError(error));
  return (data as CalendarEventRow[]).map((row) => toEvent(row, workspace.projects, workspace.locations));
}

function buildActivities(
  projects: Project[],
  tasks: Task[],
  events: CalendarEvent[],
  orders: { id: string; order_number: string; created_at: string }[],
  team: TeamMember[]
): Activity[] {
  const person = (id: string | null) => team.find((m) => m.id === id) || null;
  const items: Activity[] = [
    ...projects.map((p) => ({
      id: `project-${p.id}`, type: "project" as const, actor: person(p.createdBy),
      action: "created project", target: p.name, timestamp: p.createdAt,
    })),
    ...tasks.map((t) => ({
      id: `task-${t.id}`, type: "task" as const, actor: person(t.createdBy),
      action: "created task", target: t.title, timestamp: t.createdAt,
    })),
    ...tasks.filter((t) => t.completedAt).map((t) => ({
      id: `done-${t.id}`, type: "task" as const, actor: null,
      action: "Task completed:", target: t.title, timestamp: t.completedAt as string,
    })),
    ...events.map((e) => ({
      id: `event-${e.id}`, type: "event" as const, actor: person(e.createdBy),
      action: "scheduled", target: e.title, timestamp: e.createdAt,
    })),
    ...orders.map((o) => ({
      id: `order-${o.id}`, type: "order" as const, actor: null,
      action: "New order", target: o.order_number, timestamp: o.created_at,
    })),
  ];
  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 30);
}

/** Reminders for this user: own tasks that are due, and events starting within a day. */
export function buildNotifications(
  { tasks, upcomingEvents }: WorkspaceData,
  userId: string | null,
  readIds: string[]
): NotificationItem[] {
  const today = localDate();
  const dayAhead = Date.now() + 86_400_000;
  const items = [
    ...tasks
      .filter((t) => !t.completed && t.assigneeId === userId && t.dueDate !== null && t.dueDate <= today)
      .map((t) => ({
        // The date is part of the id, so a new due date notifies again.
        id: `task-${t.id}-${t.dueDate}`,
        type: "task" as const,
        title: t.dueDate === today ? "Task due today" : "Task overdue",
        description: `${t.title} (${t.scopeName})`,
        timeAgo: formatDate(t.dueDate),
      })),
    ...upcomingEvents
      .filter((e) => new Date(e.startsAt).getTime() <= dayAhead)
      .map((e) => ({
        id: `event-${e.id}-${e.startsAt}`,
        type: "event" as const,
        title: new Date(e.startsAt).getTime() <= Date.now() ? "Happening now" : "Coming up",
        description: `${e.title} (${e.scopeName})`,
        timeAgo: formatClock(e.startsAt),
      })),
  ];
  return items.map((item) => ({ ...item, read: readIds.includes(item.id) }));
}

const NOT_CHANGED = "Nothing was changed. The record may be gone, or you may not have permission.";

export async function saveProject(
  supabase: SupabaseClient,
  companyId: string,
  currency: string,
  input: ProjectInput,
  existing: Project | null
): Promise<SaveResult> {
  const budget = input.budget.trim() === "" ? null : Number(input.budget);
  const fields = {
    name: input.name.trim(),
    description: input.description.trim() || null,
    status: keyOf(PROJECT_STATUS, input.status),
    priority: keyOf(PRIORITY, input.priority),
    progress: input.progress,
    due_date: input.dueDate || null,
    location_id: input.locationId,
    budget_amount: budget,
    budget_currency: budget === null ? null : existing?.budgetCurrency || currency,
  };

  let projectId = existing?.id;
  let currentIds = existing?.team.map((m) => m.id) || [];
  if (existing) {
    const { data, error } = await supabase
      .from("projects")
      .update(fields)
      .eq("company_id", companyId)
      .eq("id", existing.id)
      .select("id");
    if (error) return { ok: false, error: describeError(error) };
    if (data.length === 0) return { ok: false, error: NOT_CHANGED };
  } else {
    // The function creates the project and its first member in one transaction.
    const args = Object.fromEntries(Object.entries(fields).map(([key, value]) => [`p_${key}`, value]));
    const { data, error } = await supabase.rpc("create_project_with_membership", {
      p_company_id: companyId,
      ...args,
    });
    if (error) return { ok: false, error: describeError(error) };
    projectId = data as string;
    const { data: auth } = await supabase.auth.getSession();
    // The creator is already a member, whether or not they were ticked.
    currentIds = auth.session ? [auth.session.user.id] : [];
  }

  const added = input.memberIds.filter((id) => !currentIds.includes(id));
  const removed = existing ? currentIds.filter((id) => !input.memberIds.includes(id)) : [];
  let failures = 0;
  // One at a time, so one refused person does not block the others.
  for (const userId of added) {
    const { error } = await supabase
      .from("project_members")
      .insert({ company_id: companyId, project_id: projectId, user_id: userId });
    if (error) failures += 1;
  }
  if (removed.length > 0) {
    const { data, error } = await supabase
      .from("project_members")
      .delete()
      .eq("company_id", companyId)
      .eq("project_id", projectId)
      .in("user_id", removed)
      .select("id");
    failures += error ? removed.length : removed.length - data.length;
  }
  return failures > 0
    ? {
        ok: true,
        warning: `The project was saved, but ${failures} team change${failures === 1 ? " was" : "s were"} refused. Managers can only add or remove employees who have access to the project's location.`,
      }
    : { ok: true };
}

export async function saveTask(
  supabase: SupabaseClient,
  companyId: string,
  input: TaskInput,
  existing: Task | null
): Promise<SaveResult> {
  return saveRow(supabase, "tasks", companyId, existing?.id, {
    title: input.title.trim(),
    description: input.description.trim() || null,
    project_id: input.projectId,
    location_id: input.locationId,
    status: keyOf(TASK_STATUS, input.status),
    priority: keyOf(PRIORITY, input.priority),
    assignee_id: input.assigneeId,
    due_date: input.dueDate || null,
  });
}

export function setTaskStatus(
  supabase: SupabaseClient,
  companyId: string,
  taskId: string,
  status: TaskStatus
): Promise<SaveResult> {
  return saveRow(supabase, "tasks", companyId, taskId, { status: keyOf(TASK_STATUS, status) });
}

export function saveEvent(
  supabase: SupabaseClient,
  companyId: string,
  input: EventInput,
  existing: CalendarEvent | null
): Promise<SaveResult> {
  return saveRow(supabase, "calendar_events", companyId, existing?.id, {
    title: input.title.trim(),
    description: input.description.trim() || null,
    project_id: input.projectId,
    location_id: input.locationId,
    event_type: input.type,
    starts_at: new Date(input.startsAt).toISOString(),
    ends_at: new Date(input.endsAt).toISOString(),
    meeting_url: input.meetingUrl.trim() || null,
  });
}

async function saveRow(
  supabase: SupabaseClient,
  table: "tasks" | "calendar_events",
  companyId: string,
  id: string | undefined,
  fields: Record<string, string | null>
): Promise<SaveResult> {
  const { data, error } = id
    ? await supabase.from(table).update(fields).eq("company_id", companyId).eq("id", id).select("id")
    : await supabase.from(table).insert({ company_id: companyId, ...fields }).select("id");
  if (error) return { ok: false, error: describeError(error) };
  return data.length > 0 ? { ok: true } : { ok: false, error: NOT_CHANGED };
}

export async function deleteRow(
  supabase: SupabaseClient,
  table: "projects" | "tasks" | "calendar_events",
  companyId: string,
  id: string
): Promise<SaveResult> {
  const { data, error } = await supabase.from(table).delete().eq("company_id", companyId).eq("id", id).select("id");
  if (error) return { ok: false, error: describeError(error) };
  return data.length > 0 ? { ok: true } : { ok: false, error: NOT_CHANGED };
}
