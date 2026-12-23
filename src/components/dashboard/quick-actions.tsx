"use client";

import React from "react";
import { Plus, CheckSquare, Calendar, Package, ShoppingBag } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";

export function QuickActions() {
  const { setProjectForm, setTaskForm, setActiveTab, canManageProjects, canCreateWork, hasModulePermission } =
    useDashboard();

  const actions = [
    {
      label: "New Project",
      icon: Plus,
      color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
      action: () => setProjectForm({}),
      allowed: canManageProjects,
    },
    {
      label: "Create Task",
      icon: CheckSquare,
      color: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
      action: () => setTaskForm({}),
      allowed: canCreateWork,
    },
    {
      label: "Open Orders",
      icon: ShoppingBag,
      color: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
      action: () => setActiveTab("Orders"),
      allowed: hasModulePermission("orders"),
    },
    {
      label: "Open Catalog",
      icon: Package,
      color: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
      action: () => setActiveTab("Catalog"),
      allowed: hasModulePermission("inventory"),
    },
    {
      label: "Calendar",
      icon: Calendar,
      color: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
      action: () => setActiveTab("Calendar"),
      allowed: true,
    },
  ].filter((action) => action.allowed);

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Quick Actions
        </h3>
        <span className="text-xs text-neutral-400">Shortcuts</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
