"use client";

import React from "react";
import { Plus, CheckSquare, Users, FileUp, Video, Sparkles } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function QuickActions() {
  const {
    setIsNewProjectOpen,
    setIsNewTaskOpen,
    setIsAddMemberOpen,
    setIsImportOpen,
    reminders,
  } = useDashboard();
  const { showToast } = useToast();

  const actions = [
    {
      label: "New Project",
      icon: Plus,
      color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
      action: () => setIsNewProjectOpen(true),
    },
    {
      label: "Create Task",
      icon: CheckSquare,
      color: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
      action: () => setIsNewTaskOpen(true),
    },
    {
      label: "Invite Member",
      icon: Users,
      color: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
      action: () => setIsAddMemberOpen(true),
    },
    {
      label: "Import Data",
      icon: FileUp,
      color: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
      action: () => setIsImportOpen(true),
    },
    {
      label: "Join Standup",
      icon: Video,
      color: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
      action: () => {
        showToast("Starting Standup", "Connecting to team audio room...");
      },
    },
  ];

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Quick Actions
        </h3>
        <span className="text-xs text-neutral-400">Shortcuts</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.label}
              onClick={act.action}
              className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#182620] hover:bg-neutral-100 dark:hover:bg-[#1E3028] border border-neutral-200/60 dark:border-neutral-800 transition-all hover:scale-[1.02] active:scale-[0.98] group text-center"
            >
              <div className={`p-2.5 rounded-xl ${act.color} mb-2 shadow-xs group-hover:rotate-6 transition-transform`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
