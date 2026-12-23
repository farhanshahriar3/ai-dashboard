"use client";

import React from "react";
import { useDashboard } from "@/context/dashboard-context";
import { inputClass } from "@/components/ui/form-field";
import type { WorkScope } from "@/types/dashboard";

/** Picks where a task or event belongs. One list, because it can never be both a project and a location. */
export function ScopeSelect({ value, onChange }: { value: WorkScope; onChange: (scope: WorkScope) => void }) {
  const { projects, locations, canManageWork } = useDashboard();
  const wholeCompany = canManageWork({ projectId: null, locationId: null });
  const selected = value.projectId ? `p:${value.projectId}` : value.locationId ? `l:${value.locationId}` : "";

  return (
    <select
      required={!wholeCompany}
      value={selected}
      onChange={(e) => {
        const [kind, id] = e.target.value.split(":");
        onChange({ projectId: kind === "p" ? id : null, locationId: kind === "l" ? id : null });
      }}
      className={inputClass}
    >
      <option value="" disabled={!wholeCompany}>
        {wholeCompany ? "Whole company" : "Choose a project or location"}
      </option>
      {projects.length > 0 && (
        <optgroup label="Projects">
          {projects.map((p) => (
            <option key={p.id} value={`p:${p.id}`}>
              {p.name}
            </option>
          ))}
        </optgroup>
      )}
      {locations.some((l) => l.isActive || l.id === value.locationId) && (
        <optgroup label="Locations">
          {locations
            .filter((l) => l.isActive || l.id === value.locationId)
            .map((l) => (
              <option key={l.id} value={`l:${l.id}`}>
                {l.name}
              </option>
            ))}
        </optgroup>
      )}
    </select>
  );
}
