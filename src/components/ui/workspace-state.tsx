"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";

/** Shows loading and failure for screens that read the workspace, and the screen once it is ready. */
export function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const { activeCompany, workspaceStatus, workspaceError, reloadWorkspace, truncated, setIsOnboardingOpen } =
    useDashboard();

  if (!activeCompany) {
    return (
      <Notice>
        <p>You are not part of a business yet.</p>
        <Button variant="primary" onClick={() => setIsOnboardingOpen(true)}>
          Create a Business
        </Button>
      </Notice>
    );
  }
  if (workspaceStatus === "loading") {
    return (
      <Notice role="status">
        <span className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        <p>Loading {activeCompany.company.name}…</p>
      </Notice>
    );
  }
  if (workspaceStatus === "error") {
    return (
      <Notice role="alert">
        <AlertTriangle className="w-6 h-6 text-rose-500" />
        <p>{workspaceError}</p>
        <Button onClick={() => void reloadWorkspace()}>
          <RefreshCw className="w-3.5 h-3.5" />
          Try Again
        </Button>
      </Notice>
    );
  }
  return (
    <>
      {workspaceError && (
        <p role="alert" className="mb-4 text-xs font-medium text-rose-600 dark:text-rose-400">
          Could not refresh, so this may be out of date: {workspaceError}
        </p>
      )}
      {truncated && (
        <p className="mb-4 text-xs text-amber-700 dark:text-amber-400">
          This business has more records than one page can hold. Counts here may be too low.
        </p>
      )}
      {children}
    </>
  );
}

function Notice({ children, role }: { children: React.ReactNode; role?: string }) {
  return (
    <div
      role={role}
      className="min-h-[240px] p-8 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col items-center justify-center gap-3 text-sm text-neutral-500 text-center"
    >
      {children}
    </div>
  );
}
