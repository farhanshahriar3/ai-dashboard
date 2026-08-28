"use client";

import React from "react";
import { Plus, FileUp, Calendar as CalendarIcon, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";

export function DashboardHeader() {
  const { setIsNewProjectOpen, setIsImportOpen } = useDashboard();

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight font-sans">
            Dashboard
          </h1>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80">
            <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            Live Sync
          </span>
        </div>
        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Plan, prioritize, and accomplish your tasks with ease.
        </p>
      </div>

      <div className="flex items-center gap-3 self-start md:self-auto">
        <Button
          variant="primary"
          onClick={() => setIsNewProjectOpen(true)}
          className="shadow-sm"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add Project
        </Button>

        <Button
          variant="secondary"
          onClick={() => setIsImportOpen(true)}
          className="shadow-sm"
        >
          <FileUp className="w-4 h-4 mr-1.5 text-neutral-500 dark:text-neutral-400" />
          Import Data
        </Button>
      </div>
    </div>
  );
}
