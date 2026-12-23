"use client";

import React from "react";
import { Calendar, MapPin, Pencil, Plus, Wallet } from "lucide-react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { TaskRowItem } from "@/components/views/task-row-item";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { formatDate, formatMoney } from "@/lib/utils";

export function ProjectDetailsModal() {
  const {
    openProjectId, setOpenProjectId, setProjectForm, setTaskForm, projects, tasks,
    canManageProjects, canManageWork, deleteProject,
  } = useDashboard();
  const { showToast } = useToast();
  const project = projects.find((p) => p.id === openProjectId);
  if (!project) return null;
  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const close = () => setOpenProjectId(null);

  return (
    <ModalWrapper isOpen onClose={close} title={project.name} description={project.description} maxWidth="2xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-neutral-500 dark:text-neutral-400">
          <Badge status={project.status} />
          <Badge priority={project.priority} />
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatDate(project.dueDate)}
          </span>
          {project.locationName && (
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {project.locationName}
            </span>
          )}
          {project.budgetAmount !== null && project.budgetCurrency && (
            <span className="flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" />
              {formatMoney(project.budgetAmount, project.budgetCurrency)}
            </span>
          )}
          <span className="font-semibold text-neutral-800 dark:text-neutral-200">{project.progress}% done</span>
        </div>

        {/* The database shows the full team only to people who can manage projects. */}
        {canManageProjects && (
          <div>
            <h3 className="text-sm font-bold mb-2">Team</h3>
            <div className="flex flex-wrap gap-2">
              {project.team.length === 0 && <p className="text-xs text-neutral-400">Nobody is on this project yet.</p>}
              {project.team.map((m) => (
                <span
                  key={m.id}
                  className="flex items-center gap-2 pr-3 rounded-full bg-neutral-100 dark:bg-neutral-800 text-xs font-medium"
                >
                  <Avatar initials={m.initials} avatarBg={m.avatarBg} size="xs" />
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold">Tasks</h3>
            {canManageWork({ projectId: project.id, locationId: null }) && (
              <Button
                size="sm"
                onClick={() => {
                  close();
                  setTaskForm({ projectId: project.id });
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Task
              </Button>
            )}
          </div>
          <div className="rounded-2xl border border-black/[0.05] dark:border-white/[0.07] divide-y divide-neutral-100 dark:divide-neutral-800/60 max-h-64 overflow-y-auto">
            {projectTasks.length === 0 ? (
              <p className="p-6 text-center text-xs text-neutral-400">No tasks yet.</p>
            ) : (
              projectTasks.map((task) => <TaskRowItem key={task.id} task={task} onOpen={close} />)
            )}
          </div>
        </div>

        {canManageProjects && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
            <ConfirmDelete
              question="Delete this project with all its tasks and events?"
              onConfirm={async () => {
                const result = await deleteProject(project.id);
                if (result.ok) {
                  showToast("Project deleted", project.name);
                  close();
                } else showToast("Could not delete the project", result.error || "", "error");
              }}
            />
            <Button
              variant="primary"
              onClick={() => {
                close();
                setProjectForm({ id: project.id });
              }}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Project
            </Button>
          </div>
        )}
      </div>
    </ModalWrapper>
  );
}
