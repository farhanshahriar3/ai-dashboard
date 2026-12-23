"use client";

import React, { useState } from "react";
import { CheckSquare, FolderGit2, Calendar, ShoppingBag } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Avatar } from "@/components/ui/avatar";
import { timeAgo } from "@/lib/utils";
import type { ActivityType } from "@/types/dashboard";

const ICONS = { project: FolderGit2, task: CheckSquare, event: Calendar, order: ShoppingBag };

export function ActivityFeed() {
  const { activities } = useDashboard();
  const [filter, setFilter] = useState<ActivityType | "all">("all");
  const filteredActivities = activities.filter((activity) => filter === "all" || activity.type === filter);
  // Only offer filters that can show something.
  const filters: (ActivityType | "all")[] = [
    "all",
    ...(Object.keys(ICONS) as ActivityType[]).filter((type) => activities.some((a) => a.type === type)),
  ];

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Recent Activity
          </h3>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
            The latest changes you have access to
          </p>
        </div>

        <div className="flex items-center gap-1 bg-neutral-100 dark:bg-[#192620] p-1 rounded-full border border-neutral-200/60 dark:border-neutral-800 self-start sm:self-auto">
          {filters.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize transition-all ${
                filter === cat
                  ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-xs"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filteredActivities.length === 0 && (
          <p className="py-6 text-center text-xs text-neutral-400">Nothing has happened yet.</p>
        )}
        {filteredActivities.slice(0, 6).map((activity) => {
          const Icon = ICONS[activity.type];
          return (
            <div key={activity.id} className="flex items-center justify-between p-2.5 rounded-2xl">
              <div className="flex items-center gap-3 min-w-0">
                {activity.actor && (
                  <Avatar initials={activity.actor.initials} avatarBg={activity.actor.avatarBg} size="sm" />
                )}
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 truncate">
                    {activity.actor && (
                      <span className="font-bold text-neutral-900 dark:text-neutral-50">{activity.actor.name} </span>
                    )}
                    {activity.action}{" "}
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">{activity.target}</span>
                  </p>
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    {timeAgo(activity.timestamp)}
                  </span>
                </div>
              </div>
              <div className="p-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 shrink-0 ml-2">
                <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
