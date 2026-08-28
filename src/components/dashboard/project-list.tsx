"use client";

import React from "react";
import { Plus, Code, Sparkles, Layout, Zap, Shield, Layers, ChevronRight } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/context/toast-context";

export function ProjectList() {
  const { projects, setIsNewProjectOpen } = useDashboard();
  const { showToast } = useToast();

  const getProjectIcon = (iconType: string) => {
    switch (iconType) {
      case "code":
        return <Code className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      case "sparkles":
        return <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case "layout":
        return <Layout className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case "zap":
        return <Zap className="w-4 h-4 text-orange-600 dark:text-orange-400" />;
      case "shield":
        return <Shield className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      default:
        return <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
  };

  const getIconBg = (iconType: string) => {
    switch (iconType) {
      case "code":
        return "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800";
      case "sparkles":
        return "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800";
      case "layout":
        return "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800";
      case "zap":
        return "bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-800";
      case "shield":
        return "bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800";
      default:
        return "bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700";
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      {/* Header with Title + "+ New" button matching reference */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Project
        </h3>

        <button
          onClick={() => setIsNewProjectOpen(true)}
          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          New
        </button>
      </div>

      {/* Project Items List */}
      <div className="space-y-3">
        {projects.slice(0, 5).map((project) => (
          <div
            key={project.id}
            onClick={() =>
              showToast(
                `Project: ${project.name}`,
                `Status: ${project.status} · Progress: ${project.progress}%`
              )
            }
            className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-neutral-50 dark:hover:bg-[#182620] cursor-pointer transition-colors group"
          >
            {/* Left: Project Icon + Details */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform ${getIconBg(
                  project.iconType
                )}`}
              >
                {getProjectIcon(project.iconType)}
              </div>

              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                  {project.name}
                </h4>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                  Due date: {project.dueDate}
                </p>
              </div>
            </div>

            {/* Right: Status badge or chevron */}
            <div className="flex items-center gap-2 shrink-0">
              <Badge status={project.status} size="sm" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
