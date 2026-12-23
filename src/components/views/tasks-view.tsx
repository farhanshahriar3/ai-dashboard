"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Button } from "@/components/ui/button";
import { WorkspaceGate } from "@/components/ui/workspace-state";
import { TaskRowItem } from "@/components/views/task-row-item";
import { DONE_TASK_DAYS } from "@/lib/workspace";

type Filter = "pending" | "mine" | "done" | "all";

export function TasksView() {
  const { tasks, setTaskForm, canCreateWork, supabaseUserId, workspaceStatus } = useDashboard();
  const [filter, setFilter] = useState<Filter>("pending");

  const lists = {
    pending: tasks.filter((t) => !t.completed),
    mine: tasks.filter((t) => !t.completed && t.assigneeId === supabaseUserId),
    done: tasks.filter((t) => t.completed),
    all: tasks,
  };
  const labels: Record<Filter, string> = { pending: "Active", mine: "Mine", done: "Completed", all: "All" };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Workspace Tasks
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Who is doing what, and by when. Completed tasks stay here for {DONE_TASK_DAYS} days.
          </p>
        </div>

        {canCreateWork && workspaceStatus === "ready" && (
          <Button variant="primary" onClick={() => setTaskForm({})}>
            <Plus className="w-4 h-4 mr-1.5" />
            Create Task
          </Button>
        )}
      </div>

      <WorkspaceGate>
        <div className="flex items-center gap-2 p-1.5 mb-6 bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] rounded-2xl w-fit max-w-full overflow-x-auto shadow-xs">
          {(Object.keys(labels) as Filter[]).map((key) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                filter === key
                  ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
              }`}
            >
              {labels[key]} ({lists[key].length})
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-[#121D17] rounded-3xl border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card divide-y divide-neutral-100 dark:divide-neutral-800/60 overflow-hidden">
          {lists[filter].length === 0 ? (
            <div className="p-12 text-center text-neutral-400 text-sm">
              {tasks.length === 0
                ? canCreateWork
                  ? "No tasks yet. Create the first one."
                  : "No tasks have been assigned to you yet."
                : "No tasks match this filter."}
            </div>
          ) : (
            lists[filter].map((task) => <TaskRowItem key={task.id} task={task} />)
          )}
        </div>
      </WorkspaceGate>
    </div>
  );
}
