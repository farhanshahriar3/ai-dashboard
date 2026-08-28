"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { PriorityLevel } from "@/types/dashboard";

export function NewTaskModal() {
  const { isNewTaskOpen, setIsNewTaskOpen, addTask, projects, team } = useDashboard();
  const { showToast } = useToast();

  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState(projects[0]?.id || "p-1");
  const [assigneeId, setAssigneeId] = useState(team[0]?.id || "tm-1");
  const [priority, setPriority] = useState<PriorityLevel>("High");
  const [dueDate, setDueDate] = useState("Today");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);

    const project = projects.find((p) => p.id === projectId) || projects[0];
    const assignee = team.find((t) => t.id === assigneeId) || team[0];

    setTimeout(() => {
      addTask({
        title: title.trim(),
        projectId: project.id,
        projectName: project.name,
        assignee,
        status: "In Progress",
        priority,
        dueDate,
      });

      showToast("Task Created", `"${title}" has been assigned to ${assignee.name}.`);
      setIsSubmitting(false);
      setIsNewTaskOpen(false);
      setTitle("");
    }, 300);
  };

  return (
    <ModalWrapper
      isOpen={isNewTaskOpen}
      onClose={() => setIsNewTaskOpen(false)}
      title="Create New Task"
      description="Assign actionable work items to project team members."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Task Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Audit Tailwind CSS token contrast"
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Associated Project
          </label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.status})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
              Assignee
            </label>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {team.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role.split(" ")[0]})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Due Date
          </label>
          <input
            type="text"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            placeholder="e.g. Tomorrow, Dec 12"
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={() => setIsNewTaskOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            Create Task
          </Button>
        </div>
      </form>
    </ModalWrapper>
  );
}
