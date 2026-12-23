"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { Field, FormError, inputClass } from "@/components/ui/form-field";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { PRIORITIES, PROJECT_STATUSES, type ProjectInput } from "@/lib/workspace";
import { localDate } from "@/lib/utils";
import type { Project } from "@/types/dashboard";

export function ProjectFormModal() {
  const { projectForm, setProjectForm, projects } = useDashboard();
  if (!projectForm) return null;
  const existing = projects.find((p) => p.id === projectForm.id) || null;
  // The record disappeared while the form was open.
  if (projectForm.id && !existing) return null;

  return (
    <ModalWrapper
      isOpen
      onClose={() => setProjectForm(null)}
      title={existing ? "Edit Project" : "Create New Project"}
      description="Set the goal, the people and the due date."
      maxWidth="lg"
    >
      <ProjectForm key={existing?.id || "new"} existing={existing} onDone={() => setProjectForm(null)} />
    </ModalWrapper>
  );
}

function ProjectForm({ existing, onDone }: { existing: Project | null; onDone: () => void }) {
  const { team, locations, activeCompany, supabaseUserId, saveProject, mustChooseLocation } = useDashboard();
  const { showToast } = useToast();
  const [form, setForm] = useState<ProjectInput>({
    name: existing?.name || "",
    description: existing?.description || "",
    status: existing?.storedStatus || "Planning",
    priority: existing?.priority || "Medium",
    progress: existing?.progress || 0,
    dueDate: existing ? existing.dueDate || "" : localDate(new Date(), 14),
    budget: existing?.budgetAmount?.toString() || "",
    locationId: existing?.locationId || null,
    memberIds: existing ? existing.team.map((m) => m.id) : supabaseUserId ? [supabaseUserId] : [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<ProjectInput>) => setForm((prev) => ({ ...prev, ...change }));
  const isManager = activeCompany?.membership.role === "manager";
  const currency = existing?.budgetCurrency || activeCompany?.company.default_currency || "USD";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Give the project a name.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await saveProject(form, existing);
    setSaving(false);
    if (!result.ok) {
      setError(result.error || "Could not save the project.");
      return;
    }
    if (result.warning) showToast("Project saved in part", result.warning, "error");
    else showToast(existing ? "Project updated" : "Project created", form.name.trim());
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Project Name *">
        <input
          type="text"
          required
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="e.g. Eid collection launch"
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Status">
          <select
            value={form.status}
            onChange={(e) => {
              const status = e.target.value as ProjectInput["status"];
              set(status === "Completed" ? { status, progress: 100 } : { status });
            }}
            className={inputClass}
          >
            {PROJECT_STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select
            value={form.priority}
            onChange={(e) => set({ priority: e.target.value as ProjectInput["priority"] })}
            className={inputClass}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </Field>
        <Field label="Due Date">
          <input type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} className={inputClass} />
        </Field>
        <Field label={`Budget (${currency})`}>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.budget}
            onChange={(e) => set({ budget: e.target.value })}
            placeholder="Optional"
            className={inputClass}
          />
        </Field>
        {(locations.length > 0 || mustChooseLocation) && (
          <Field label="Location" hint={existing && isManager ? "Only an owner or admin can change this." : undefined}>
            <select
              required={mustChooseLocation}
              disabled={Boolean(existing) && isManager}
              value={form.locationId || ""}
              onChange={(e) => set({ locationId: e.target.value || null })}
              className={inputClass}
            >
              <option value="" disabled={mustChooseLocation}>
                {mustChooseLocation ? "Choose a location" : "Whole company"}
              </option>
              {locations
                .filter((l) => l.isActive || l.id === form.locationId)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {existing && (
          <Field label={`Progress: ${form.progress}%`}>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={form.progress}
              onChange={(e) => set({ progress: Number(e.target.value) })}
              className="w-full accent-emerald-600 mt-2"
            />
          </Field>
        )}
      </div>

      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
          Team
        </legend>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-0.5">
          {team.map((member) => {
            const selected = form.memberIds.includes(member.id);
            // The database always adds whoever creates the project.
            const locked = !existing && member.id === supabaseUserId;
            return (
              <button
                type="button"
                key={member.id}
                disabled={locked}
                aria-pressed={selected}
                onClick={() =>
                  set({
                    memberIds: selected
                      ? form.memberIds.filter((id) => id !== member.id)
                      : [...form.memberIds, member.id],
                  })
                }
                className={`flex items-center gap-2 p-2 rounded-2xl border text-left text-xs transition-all ${
                  selected
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200"
                    : "bg-neutral-50 dark:bg-[#192620] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400"
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-emerald-200 dark:bg-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {member.initials}
                </span>
                <span className="truncate font-medium">{member.name}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field label="Description">
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="What should be finished, and why?"
          className={`${inputClass} resize-none`}
        />
      </Field>

      <FormError message={error} />
      <div className="flex items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={saving}>
          {existing ? "Save Changes" : "Create Project"}
        </Button>
      </div>
    </form>
  );
}
