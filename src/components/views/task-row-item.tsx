"use client";

import React, { useState } from "react";
import { Calendar, CheckSquare } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { formatDate, localDate } from "@/lib/utils";
import type { Task } from "@/types/dashboard";

/** One task: tick it off, or open it. */
export function TaskRowItem({ task, onOpen }: { task: Task; onOpen?: () => void }) {
  const { setTaskStatus, setTaskForm, canManageWork, supabaseUserId } = useDashboard();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const canTick = canManageWork(task) || task.assigneeId === supabaseUserId;
  const overdue = !task.completed && task.dueDate !== null && task.dueDate < localDate();

  const handleToggle = async () => {
    setSaving(true);
    const result = await setTaskStatus(task.id, task.completed ? "In Progress" : "Done");
    setSaving(false);
    if (result.ok) showToast(task.completed ? "Task reopened" : "Task completed", task.title);
    else showToast("Could not update the task", result.error || "", "error");
  };

  return (
    <div
      className={`p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/70 dark:hover:bg-[#17241E] transition-colors ${
        task.completed ? "opacity-65" : ""
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          onClick={() => void handleToggle()}
          disabled={!canTick || saving}
          aria-pressed={task.completed}
          aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
          className={`w-5 h-5 shrink-0 rounded-lg flex items-center justify-center border transition-all disabled:cursor-not-allowed ${
            saving ? "animate-pulse" : ""
          } ${
            task.completed
              ? "bg-emerald-600 border-emerald-600 text-white"
              : "border-neutral-300 dark:border-neutral-600 hover:border-emerald-500"
          }`}
        >
          {task.completed && <CheckSquare className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={() => {
            onOpen?.();
            setTaskForm({ id: task.id });
          }}
          className="min-w-0 text-left"
        >
          <span
            className={`block text-sm font-semibold truncate ${
              task.completed
                ? "line-through text-neutral-400 dark:text-neutral-500"
                : "text-neutral-900 dark:text-neutral-100"
            }`}
          >
            {task.title}
          </span>
          <span className="flex items-center gap-3 text-[11px] text-neutral-400 mt-1">
            <span className="font-medium text-emerald-700 dark:text-emerald-400 truncate">{task.scopeName}</span>
            <span
              className={`flex items-center gap-1 shrink-0 ${overdue ? "text-rose-600 dark:text-rose-400 font-semibold" : ""}`}
            >
              <Calendar className="w-3 h-3" />
              {overdue ? `Overdue: ${formatDate(task.dueDate)}` : formatDate(task.dueDate)}
            </span>
          </span>
        </button>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Badge priority={task.priority} size="sm" />
        {task.assignee ? (
          <span title={task.assignee.name}>
            <Avatar initials={task.assignee.initials} avatarBg={task.assignee.avatarBg} size="xs" />
          </span>
        ) : (
          <span className="text-[11px] text-neutral-400">{task.assigneeId ? "Former member" : "Unassigned"}</span>
        )}
      </div>
    </div>
  );
}
