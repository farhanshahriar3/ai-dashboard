"use client";

import React, { useState } from "react";
import { Activity as ActivityIcon, MessageSquare, CheckSquare, FolderGit2, FileText, ArrowRight } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/context/toast-context";

export function ActivityFeed() {
  const { activities } = useDashboard();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<string>("all");

  const filteredActivities = activities.filter((act) => {
    if (filter === "all") return true;
    return act.type === filter;
  });

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "project":
        return <FolderGit2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
      case "task":
        return <CheckSquare className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />;
      case "file":
        return <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
      case "comment":
        return <MessageSquare className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />;
      default:
        return <ActivityIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Recent Activity
          </h3>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
            Real-time collaboration stream
          </p>
        </div>

        <div className="flex items-center gap-1 bg-neutral-100 dark:bg-[#192620] p-1 rounded-full border border-neutral-200/60 dark:border-neutral-800 self-start sm:self-auto">
          {["all", "project", "task", "file"].map((cat) => (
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
        {filteredActivities.slice(0, 4).map((activity) => (
          <div
            key={activity.id}
            onClick={() => showToast(activity.userName, `${activity.action} ${activity.target}`)}
            className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-neutral-50 dark:hover:bg-[#182620] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                initials={activity.userInitials}
                name={activity.userName}
                avatarBg={activity.userAvatarBg}
                size="sm"
              />

              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 truncate">
                  <span className="font-bold text-neutral-900 dark:text-neutral-50">
                    {activity.userName}
                  </span>{" "}
                  {activity.action}{" "}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {activity.target}
                  </span>
                </p>
                <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  {activity.timeAgo}
                </span>
              </div>
            </div>

            <div className="p-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 shrink-0 ml-2">
              {getActivityIcon(activity.type)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
