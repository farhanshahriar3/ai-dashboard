"use client";

import React from "react";
import { useDashboard } from "@/context/dashboard-context";
import { Avatar } from "@/components/ui/avatar";

export function TeamCollaboration() {
  const { team, tasks, setActiveTab } = useDashboard();
  const openTasks = (memberId: string) => tasks.filter((t) => !t.completed && t.assigneeId === memberId).length;
  const busiest = team
    .map((member) => ({ member, open: openTasks(member.id) }))
    .sort((a, b) => b.open - a.open)
    .slice(0, 4);

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">Team</h3>
        <button
          onClick={() => setActiveTab("Team")}
          className="px-3 py-1 text-xs font-semibold rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors shadow-xs"
        >
          {team.length} member{team.length === 1 ? "" : "s"}
        </button>
      </div>

      <div className="space-y-3">
        {busiest.map(({ member, open }) => (
          <div key={member.id} className="flex items-center justify-between p-2.5 rounded-2xl">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar initials={member.initials} avatarBg={member.avatarBg} size="md" />
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                  {member.name}
                </h4>
                {member.title && <p className="text-[11px] text-neutral-400 mt-0.5 truncate">{member.title}</p>}
              </div>
            </div>
            <span className="shrink-0 ml-2 text-xs text-neutral-500 dark:text-neutral-400">
              {open} open task{open === 1 ? "" : "s"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
