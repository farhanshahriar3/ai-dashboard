"use client";

import React from "react";
import { CheckSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";

const MODEL_LABELS = {
  online_only: "Online business",
  physical_retail: "Retail business",
  hybrid: "Online and retail",
  enterprise: "Enterprise",
};

export function DashboardHeader() {
  const { activeCompany, activeOperatingModel, canManageProjects, canCreateWork, setProjectForm, setTaskForm } =
    useDashboard();

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight font-sans">
            Dashboard
          </h1>
          {activeOperatingModel && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80">
              {MODEL_LABELS[activeOperatingModel]}
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          {activeCompany
            ? `What is happening at ${activeCompany.company.name}.`
            : "Create a business to see its numbers here."}
        </p>
      </div>

      <div className="flex items-center gap-3 self-start md:self-auto">
        {canManageProjects && (
          <Button variant="primary" onClick={() => setProjectForm({})} className="shadow-sm">
            <Plus className="w-4 h-4 mr-1.5" />
            Add Project
          </Button>
        )}
        {canCreateWork && (
          <Button variant="secondary" onClick={() => setTaskForm({})} className="shadow-sm">
            <CheckSquare className="w-4 h-4 mr-1.5 text-neutral-500 dark:text-neutral-400" />
            Add Task
          </Button>
        )}
      </div>
    </div>
  );
}
