"use client";

import React, { useState } from "react";
import { Plus, Search, Calendar } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { WorkspaceGate } from "@/components/ui/workspace-state";
import { formatDate } from "@/lib/utils";

export function ProjectsView() {
  const { projects, setProjectForm, setOpenProjectId, canManageProjects, workspaceStatus } = useDashboard();
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [search, setSearch] = useState<string>("");

  const filteredProjects = projects.filter((p) => {
    const matchesStatus = filterStatus === "All" || p.status === filterStatus;
    const matchesSearch = `${p.name} ${p.locationName || ""}`.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Projects Workspace
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Plan larger pieces of work, and see who is on them and how far they are.
          </p>
        </div>

        {canManageProjects && workspaceStatus === "ready" && (
          <Button variant="primary" onClick={() => setProjectForm({})}>
            <Plus className="w-4 h-4 mr-1.5" />
            Create Project
          </Button>
        )}
      </div>

      <WorkspaceGate>
      {/* Filter and Search Bar */}
      <div className="mb-6 flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-72 px-3.5 py-2 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700">
          <Search className="w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full bg-transparent text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {["All", "Planning", "In Progress", "In Review", "Overdue", "Completed"].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                filterStatus === status
                  ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 bg-neutral-100 dark:bg-neutral-800"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {filteredProjects.length === 0 && (
        <div className="p-12 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] text-center text-sm text-neutral-400">
          {projects.length > 0
            ? "No projects match this search."
            : canManageProjects
            ? "No projects yet. Create the first one."
            : "You are not on any project yet."}
        </div>
      )}

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProjects.map((project) => (
          <button
            key={project.id}
            type="button"
            onClick={() => setOpenProjectId(project.id)}
            className="text-left p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card hover:shadow-orbit-hover transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-3">
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full">
                  {project.locationName || "Whole company"}
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge status={project.status} size="sm" />
                </div>
              </div>

              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 tracking-tight leading-snug">
                {project.name}
              </h3>

              {project.description && (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 line-clamp-2 leading-relaxed">
                  {project.description}
                </p>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-black/[0.04] dark:border-white/[0.06] space-y-3">
              {/* Progress bar */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-neutral-400">Progress</span>
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">{project.progress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-neutral-400">
                <div className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{formatDate(project.dueDate)}</span>
                </div>

                <div className="flex -space-x-1.5">
                  {project.team.slice(0, 5).map((m) => (
                    <Avatar
                      key={m.id}
                      initials={m.initials}
                      avatarBg={m.avatarBg}
                      size="xs"
                    />
                  ))}
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
      </WorkspaceGate>
    </div>
  );
}
