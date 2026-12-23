"use client";

import React from "react";
import { Plus, Layers } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export function ProjectList() {
  const { projects, setProjectForm, setOpenProjectId, canManageProjects } = useDashboard();
  const shown = projects.filter((p) => p.storedStatus !== "Completed").slice(0, 5);

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      {/* Header with Title + "+ New" button matching reference */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Active Projects
        </h3>

        {canManageProjects && (
          <button
            onClick={() => setProjectForm({})}
            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        )}
      </div>

      {/* Project Items List */}
      <div className="space-y-3">
        {shown.length === 0 && <p className="py-6 text-center text-xs text-neutral-400">No active projects.</p>}
        {shown.map((project) => (
          <button
            key={project.id}
            type="button"
            onClick={() => setOpenProjectId(project.id)}
            className="w-full text-left flex items-center justify-between p-2.5 rounded-2xl hover:bg-neutral-50 dark:hover:bg-[#182620] transition-colors group"
          >
            {/* Left: Project Icon + Details */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>

              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                  {project.name}
                </h4>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                  {project.dueDate ? `Due ${formatDate(project.dueDate)}` : "No due date"} · {project.progress}%
                </p>
              </div>
            </div>

            {/* Right: Status badge or chevron */}
            <div className="flex items-center gap-2 shrink-0">
              <Badge status={project.status} size="sm" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
