"use client";

import React from "react";
import { useDashboard } from "@/context/dashboard-context";
import { Avatar } from "@/components/ui/avatar";
import { WorkspaceGate } from "@/components/ui/workspace-state";

export function TeamView() {
  const { team, tasks, projects, activeCompany } = useDashboard();

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Team Directory
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Active members{activeCompany ? ` of ${activeCompany.company.name}` : ""}. The counts cover the work you can see.
        </p>
      </div>

      <WorkspaceGate>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {team.map((member) => (
            <div
              key={member.id}
              className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card"
            >
              <div className="flex items-center gap-3 mb-3">
                <Avatar initials={member.initials} avatarBg={member.avatarBg} size="lg" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">{member.name}</h3>
                  <p className="text-xs text-neutral-400 truncate">{member.title || "No job title yet"}</p>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#1A2822] text-xs text-neutral-600 dark:text-neutral-300 flex justify-between">
                <span>{tasks.filter((t) => !t.completed && t.assigneeId === member.id).length} open tasks</span>
                <span>{projects.filter((p) => p.team.some((m) => m.id === member.id)).length} projects</span>
              </div>
            </div>
          ))}
        </div>
      </WorkspaceGate>
    </div>
  );
}
