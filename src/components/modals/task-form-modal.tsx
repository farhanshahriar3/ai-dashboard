"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Field, FormError, inputClass } from "@/components/ui/form-field";
import { ScopeSelect } from "@/components/ui/scope-select";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { PRIORITIES, TASK_STATUSES, type TaskInput } from "@/lib/workspace";
import { formatDate } from "@/lib/utils";
import type { Task } from "@/types/dashboard";

export function TaskFormModal() {
  const { taskForm, setTaskForm, tasks, canManageWork, workspaceStatus } = useDashboard();
  if (!taskForm || workspaceStatus !== "ready") return null;
  const existing = tasks.find((t) => t.id === taskForm.id) || null;
  if (taskForm.id && !existing) return null;
  const close = () => setTaskForm(null);

  if (existing && !canManageWork(existing)) {
    return (
      <ModalWrapper isOpen onClose={close} title={existing.title} description={existing.scopeName} maxWidth="md">
        <TaskSummary task={existing} onDone={close} />
      </ModalWrapper>
    );
  }
  return (
    <ModalWrapper
      isOpen
      onClose={close}
      title={existing ? "Edit Task" : "Create New Task"}
      description="Say what needs doing, by whom and by when."
      maxWidth="md"
    >
      <TaskForm key={existing?.id || "new"} existing={existing} projectId={taskForm.projectId || null} onDone={close} />
    </ModalWrapper>
  );
}

function TaskForm({
  existing,
  projectId,
  onDone,
}: {
  existing: Task | null;
  projectId: string | null;
  onDone: () => void;
}) {
  const { team, projects, saveTask, deleteTask, canManageWork } = useDashboard();
  const { showToast } = useToast();
  const [form, setForm] = useState<TaskInput>({
    title: existing?.title || "",
    description: existing?.description || "",
    status: existing?.status || "Todo",
    priority: existing?.priority || "Medium",
    assigneeId: existing?.assigneeId || null,
    dueDate: existing?.dueDate || "",
    projectId: existing ? existing.projectId : projectId,
    locationId: existing?.locationId || null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<TaskInput>) => setForm((prev) => ({ ...prev, ...change }));

  // People already on the project come first: they can always be assigned.
  const onProject = projects.find((p) => p.id === form.projectId)?.team || [];
  const others = team.filter((m) => !onProject.some((p) => p.id === m.id));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Give the task a title.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await saveTask(form, existing);
    setSaving(false);
    if (!result.ok) {
      setError(result.error || "Could not save the task.");
      return;
    }
    showToast(existing ? "Task updated" : "Task created", form.title.trim());
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Task Title *">
        <input
          type="text"
          required
          maxLength={200}
          value={form.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. Photograph the new shirts"
          className={inputClass}
        />
      </Field>

      <Field label="Belongs To">
        <ScopeSelect value={form} onChange={set} />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          label="Assignee"
          hint={form.projectId ? "Managers and employees must be on the project's team and have access to its location." : undefined}
        >
          <select
            value={form.assigneeId || ""}
            onChange={(e) => set({ assigneeId: e.target.value || null })}
            className={inputClass}
          >
            <option value="">Unassigned</option>
            {form.assigneeId && !team.some((m) => m.id === form.assigneeId) && (
              <option value={form.assigneeId}>Former member</option>
            )}
            {onProject.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
            {others.length > 0 && (
              <optgroup label={form.projectId ? "Other members" : "Everyone"}>
                {others.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </Field>
        <Field label="Due Date">
          <input type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Status">
          <select
            value={form.status}
            onChange={(e) => set({ status: e.target.value as TaskInput["status"] })}
            className={inputClass}
          >
            {TASK_STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select
            value={form.priority}
            onChange={(e) => set({ priority: e.target.value as TaskInput["priority"] })}
            className={inputClass}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Description">
        <textarea
          rows={3}
          maxLength={5000}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          className={`${inputClass} resize-none`}
        />
      </Field>

      <FormError message={error} />
      <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
        {existing && canManageWork(existing, "delete") && (
          <div className="mr-auto">
            <ConfirmDelete
              question="Delete this task?"
              onConfirm={async () => {
                const result = await deleteTask(existing.id);
                if (result.ok) {
                  showToast("Task deleted", existing.title);
                  onDone();
                } else setError(result.error || "Could not delete the task.");
              }}
            />
          </div>
        )}
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={saving}>
          {existing ? "Save Changes" : "Create Task"}
        </Button>
      </div>
    </form>
  );
}

/** For people who may read the task. Its assignee can also move it along. */
function TaskSummary({ task, onDone }: { task: Task; onDone: () => void }) {
  const { setTaskStatus, supabaseUserId } = useDashboard();
  const { showToast } = useToast();
  const [status, setStatus] = useState(task.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMine = task.assigneeId === supabaseUserId;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const result = await setTaskStatus(task.id, status);
    setSaving(false);
    if (result.ok) {
      showToast("Task updated", task.title);
      onDone();
    } else setError(result.error || "Could not update the task.");
  };

  return (
    <div className="space-y-4 text-sm">
      {task.description && <p className="whitespace-pre-wrap">{task.description}</p>}
      <p className="text-xs text-neutral-500">
        {task.priority} priority · {formatDate(task.dueDate)} · {task.assignee?.name || "Unassigned"}
      </p>
      {isMine ? (
        <>
          <Field label="Status">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Task["status"])}
              className={inputClass}
            >
              {TASK_STATUSES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </Field>
          <FormError message={error} />
          <div className="flex justify-end">
            <Button variant="primary" isLoading={saving} onClick={() => void handleSave()}>
              Save Status
            </Button>
          </div>
        </>
      ) : (
        <p className="text-xs text-neutral-400">Only its assignee or a manager can change this task.</p>
      )}
    </div>
  );
}
