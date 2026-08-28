"use client";

import React from "react";
import { Plus } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/context/toast-context";

export function TeamCollaboration() {
  const { team, setIsAddMemberOpen } = useDashboard();
  const { showToast } = useToast();

  const getMemberBadgeStatus = (index: number) => {
    switch (index) {
      case 0:
        return "Completed";
      case 1:
        return "In Progress";
      case 2:
        return "Pending";
      case 3:
        return "In Progress";
      default:
        return "In Progress";
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      {/* Header with Title + "+ Add Member" button */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Team Collaboration
        </h3>

        <button
          onClick={() => setIsAddMemberOpen(true)}
          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Member
        </button>
      </div>

      {/* Team Members List */}
      <div className="space-y-3">
        {team.slice(0, 4).map((member, index) => {
          const status = getMemberBadgeStatus(index);

          return (
            <div
              key={member.id}
              onClick={() =>
                showToast(
                  member.name,
                  `${member.role} · ${member.currentActivity}`
                )
              }
              className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-neutral-50 dark:hover:bg-[#182620] cursor-pointer transition-colors group"
            >
              {/* Left: Avatar + Details */}
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  initials={member.initials}
                  name={member.name}
                  avatarBg={member.avatarBg}
                  status={member.status}
                  size="md"
                />

                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                    {member.name}
                  </h4>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5 truncate">
                    Working on <span className="text-neutral-600 dark:text-neutral-300 font-medium">{member.currentActivity}</span>
                  </p>
                </div>
              </div>

              {/* Right: Activity Status Badge */}
              <div className="shrink-0 ml-2">
                <Badge status={status as any} size="sm" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
