"use client";

import React, { useState } from "react";
import { Plus, CheckSquare, Square, Filter, Calendar, Tag, AlertCircle } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/context/toast-context";

export function TasksView() {
  const { tasks, toggleTask, setIsNewTaskOpen } = useDashboard();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");

  const filteredTasks = tasks.filter((t) => {
    if (filter === "pending") return !t.completed;
    if (filter === "done") return t.completed;
    return true;
  });

  const handleToggle = (taskId: string, title: string, completed: boolean) => {
    toggleTask(taskId);
    showToast(
      completed ? "Task Reopened" : "Task Completed! 🎉",
      `"${title}" is marked as ${completed ? "in progress" : "completed"}.`
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Workspace Tasks
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Track individual work items, assignees, and sprint deliverables.
          </p>
        </div>

        <Button variant="primary" onClick={() => setIsNewTaskOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          Create Task
        </Button>
      </div>

      <div className="flex items-center gap-2 p-1.5 bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] rounded-2xl w-fit shadow-xs">
        <button
          onClick={() => setFilter("all")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            filter === "all"
              ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          All ({tasks.length})
        </button>
        <button
          onClick={() => setFilter("pending")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            filter === "pending"
              ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          Active ({tasks.filter((t) => !t.completed).length})
        </button>
        <button
          onClick={() => setFilter("done")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            filter === "done"
              ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          Completed ({tasks.filter((t) => t.completed).length})
        </button>
      </div>

      <div className="bg-white dark:bg-[#121D17] rounded-3xl border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card divide-y divide-neutral-100 dark:divide-neutral-800/60 overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center text-neutral-400 text-sm">
            No tasks found matching current filter.
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/70 dark:hover:bg-[#17241E] transition-colors ${
                task.completed ? "opacity-65" : ""
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <button
                  onClick={() => handleToggle(task.id, task.title, task.completed)}
                  className={`w-5 h-5 rounded-lg flex items-center justify-center border transition-all ${
                    task.completed
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "border-neutral-300 dark:border-neutral-600 hover:border-emerald-500"
                  }`}
                  aria-label="Toggle task completion"
                >
                  {task.completed && <CheckSquare className="w-3.5 h-3.5" />}
                </button>

                <div className="min-w-0">
                  <h4
                    className={`text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate ${
                      task.completed ? "line-through text-neutral-400 dark:text-neutral-500" : ""
                    }`}
                  >
                    {task.title}
                  </h4>
                  <div className="flex items-center gap-3 text-[11px] text-neutral-400 mt-1">
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {task.projectName}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {task.dueDate}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Badge priority={task.priority} size="sm" />
                <Avatar
                  initials={task.assignee.initials}
                  name={task.assignee.name}
                  avatarBg={task.assignee.avatarBg}
                  size="xs"
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
