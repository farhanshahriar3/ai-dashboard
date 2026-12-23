"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Field, FormError, inputClass } from "@/components/ui/form-field";
import { ScopeSelect } from "@/components/ui/scope-select";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import type { EventInput } from "@/lib/workspace";
import { localDate } from "@/lib/utils";
import type { CalendarEvent } from "@/types/dashboard";

const TYPES: Record<CalendarEvent["type"], string> = {
  meeting: "Meeting",
  deadline: "Deadline",
  review: "Review",
  milestone: "Milestone",
  general: "General",
};

/** The value a datetime-local input needs, in the viewer's time zone. */
function toInputValue(timestamp: string): string {
  const date = new Date(timestamp);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${localDate(date)}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function EventFormModal({
  existing,
  day,
  onClose,
}: {
  existing: CalendarEvent | null;
  day: string;
  onClose: () => void;
}) {
  const { saveEvent, deleteEvent, canManageWork } = useDashboard();
  const { showToast } = useToast();
  const [form, setForm] = useState<EventInput>({
    title: existing?.title || "",
    description: existing?.description || "",
    type: existing?.type || "meeting",
    startsAt: existing ? toInputValue(existing.startsAt) : `${day}T09:00`,
    endsAt: existing ? toInputValue(existing.endsAt) : `${day}T10:00`,
    meetingUrl: existing?.meetingUrl || "",
    projectId: existing?.projectId || null,
    locationId: existing?.locationId || null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<EventInput>) => setForm((prev) => ({ ...prev, ...change }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return setError("Give the event a title.");
    if (form.endsAt < form.startsAt) return setError("The end must be after the start.");
    setSaving(true);
    setError(null);
    const result = await saveEvent(form, existing);
    setSaving(false);
    if (!result.ok) return setError(result.error || "Could not save the event.");
    showToast(existing ? "Event updated" : "Event scheduled", form.title.trim());
    onClose();
  };

  return (
    <ModalWrapper
      isOpen
      onClose={onClose}
      title={existing ? "Edit Event" : "New Event"}
      description="Everyone with access to the chosen project, location or company can see it."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Event Title *">
          <input
            type="text"
            required
            maxLength={200}
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="e.g. Weekly stock review"
            className={inputClass}
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Starts">
            <input
              type="datetime-local"
              required
              value={form.startsAt}
              onChange={(e) =>
                // Never leave the end before the start.
                set({ startsAt: e.target.value, endsAt: form.endsAt < e.target.value ? e.target.value : form.endsAt })
              }
              className={inputClass}
            />
          </Field>
          <Field label="Ends">
            <input
              type="datetime-local"
              required
              min={form.startsAt}
              value={form.endsAt}
              onChange={(e) => set({ endsAt: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Type">
            <select
              value={form.type}
              onChange={(e) => set({ type: e.target.value as EventInput["type"] })}
              className={inputClass}
            >
              {Object.entries(TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Belongs To">
            <ScopeSelect value={form} onChange={set} />
          </Field>
        </div>
        <Field label="Meeting Link" hint="Optional. Paste a link from Google Meet, Zoom or similar.">
          <input
            type="url"
            value={form.meetingUrl}
            onChange={(e) => set({ meetingUrl: e.target.value })}
            placeholder="https://"
            className={inputClass}
          />
        </Field>
        <Field label="Description">
          <textarea
            rows={2}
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
                question="Delete this event?"
                onConfirm={async () => {
                  const result = await deleteEvent(existing.id);
                  if (result.ok) {
                    showToast("Event deleted", existing.title);
                    onClose();
                  } else setError(result.error || "Could not delete the event.");
                }}
              />
            </div>
          )}
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={saving}>
            {existing ? "Save Changes" : "Save Event"}
          </Button>
        </div>
      </form>
    </ModalWrapper>
  );
}
