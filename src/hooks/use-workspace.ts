"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildNotifications,
  deleteRow,
  EMPTY_WORKSPACE,
  loadWorkspace,
  saveEvent,
  saveProject,
  saveTask,
  setTaskStatus,
  type EventInput,
  type ProjectInput,
  type SaveResult,
  type TaskInput,
  type WorkspaceData,
} from "@/lib/workspace";
import type { CompanyMembershipContext } from "@/context/dashboard-context";
import type { AppModule } from "@/types/database";
import type { CalendarEvent, Project, Task, TaskStatus, WorkScope } from "@/types/dashboard";

const READ_KEY = "astro_read_notifications";

function storedReadIds(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(READ_KEY) || "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Projects, tasks, events and dashboard numbers of the active business. */
export function useWorkspace(
  active: CompanyMembershipContext | null,
  userId: string | null,
  hasModulePermission: (module: AppModule, action?: "read" | "write" | "delete" | "approve") => boolean
) {
  const companyId = active?.company.id || null;
  const currency = active?.company.default_currency || "USD";
  const [loaded, setLoaded] = useState<{ companyId: string; data: WorkspaceData } | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [readIds, setReadIds] = useState<string[]>([]);
  const latestRequest = useRef(0);

  useEffect(() => setReadIds(storedReadIds()), []);

  const reloadWorkspace = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    if (!companyId) return;
    try {
      const data = await loadWorkspace(getSupabaseBrowserClient(), companyId);
      if (request !== latestRequest.current) return; // a newer request, or another business
      setLoaded({ companyId, data });
      setWorkspaceError(null);
    } catch (error) {
      if (request !== latestRequest.current) return;
      setWorkspaceError(error instanceof Error ? error.message : "Could not load your workspace.");
    }
  }, [companyId]);

  useEffect(() => {
    setWorkspaceError(null);
    void reloadWorkspace();
  }, [reloadWorkspace]);

  // Data of another business is never returned, not even for one render.
  const ready = loaded !== null && loaded.companyId === companyId;
  const data = ready ? loaded.data : EMPTY_WORKSPACE;

  const change = useCallback(
    async (action: (id: string) => Promise<SaveResult>): Promise<SaveResult> => {
      if (!companyId) return { ok: false, error: "Select a business first." };
      try {
        const result = await action(companyId);
        if (result.ok) await reloadWorkspace();
        return result;
      } catch {
        return { ok: false, error: "Could not reach the server. Check your connection and try again." };
      }
    },
    [companyId, reloadWorkspace]
  );

  const actions = useMemo(
    () => ({
      saveProject: (input: ProjectInput, existing: Project | null) =>
        change((id) => saveProject(getSupabaseBrowserClient(), id, currency, input, existing)),
      deleteProject: (projectId: string) =>
        change((id) => deleteRow(getSupabaseBrowserClient(), "projects", id, projectId)),
      saveTask: (input: TaskInput, existing: Task | null) =>
        change((id) => saveTask(getSupabaseBrowserClient(), id, input, existing)),
      setTaskStatus: (taskId: string, status: TaskStatus) =>
        change((id) => setTaskStatus(getSupabaseBrowserClient(), id, taskId, status)),
      deleteTask: (taskId: string) => change((id) => deleteRow(getSupabaseBrowserClient(), "tasks", id, taskId)),
      saveEvent: (input: EventInput, existing: CalendarEvent | null) =>
        change((id) => saveEvent(getSupabaseBrowserClient(), id, input, existing)),
      deleteEvent: (eventId: string) =>
        change((id) => deleteRow(getSupabaseBrowserClient(), "calendar_events", id, eventId)),
    }),
    [change, currency]
  );

  // These only decide which buttons to show. The database checks every change.
  const role = active?.membership.role;
  const companyWide = active?.membership.access_scope === "company_wide";
  const isAdmin = role === "owner" || role === "admin";
  const canManageProjects = isAdmin || role === "manager";
  const canManageWork = useCallback(
    ({ projectId, locationId }: WorkScope, action: "write" | "delete" = "write") => {
      if (isAdmin) return true;
      if (role !== "manager" && !(role === "employee" && hasModulePermission("projects", action))) return false;
      return Boolean(projectId || locationId) || companyWide;
    },
    [isAdmin, role, companyWide, hasModulePermission]
  );
  const canCreateWork =
    canManageWork({ projectId: null, locationId: null }) ||
    (canManageWork({ projectId: "any", locationId: null }) && data.projects.length + data.locations.length > 0);

  const notifications = useMemo(() => buildNotifications(data, userId, readIds), [data, userId, readIds]);
  const markNotificationsAsRead = useCallback((ids: string[]) => {
    setReadIds((previous) => {
      const next = Array.from(new Set([...previous, ...ids])).slice(-200);
      try {
        window.localStorage.setItem(READ_KEY, JSON.stringify(next));
      } catch {
        // Storage is full or blocked: the items stay read until the next visit.
      }
      return next;
    });
  }, []);

  return {
    ...data,
    ...actions,
    workspaceStatus: ready ? ("ready" as const) : workspaceError ? ("error" as const) : ("loading" as const),
    workspaceError,
    reloadWorkspace,
    canManageProjects,
    canManageWork,
    canCreateWork,
    /** A location-scoped manager cannot create company-wide projects. */
    mustChooseLocation: role === "manager" && !companyWide,
    notifications,
    markNotificationsAsRead,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
