"use client";

import React from "react";
import { Field, inputClass } from "@/components/ui/form-field";
import { useDashboard } from "@/context/dashboard-context";
import {
  DEFAULT_PERMISSIONS,
  MODULES,
  ROLES,
  type InvitableRole,
  type MemberAccess,
  type ModulePermission,
} from "@/lib/team";
import type { AppModule } from "@/types/database";

type Right = "can_read" | "can_write" | "can_delete";
const RIGHTS: { key: Right; label: string }[] = [
  { key: "can_read", label: "See" },
  { key: "can_write", label: "Add and edit" },
  { key: "can_delete", label: "Delete" },
];

export function defaultAccess(role: InvitableRole): MemberAccess {
  return {
    role,
    scope: role === "admin" || role === "accountant" ? "company_wide" : "location_scoped",
    locationIds: [],
    permissions: DEFAULT_PERMISSIONS[role],
  };
}

/** Role, scope, locations and permissions, for inviting and for editing. */
export function MemberAccessFields({
  value,
  onChange,
}: {
  value: MemberAccess;
  onChange: (access: MemberAccess) => void;
}) {
  const { locations, activeCompany } = useDashboard();
  const isOwner = activeCompany?.membership.role === "owner";
  const canScope = value.role === "manager" || value.role === "employee";
  const shownLocations = locations.filter((l) => l.isActive || value.locationIds.includes(l.id));

  const setRight = (module: AppModule, right: Right, on: boolean) => {
    const current: ModulePermission = value.permissions.find((p) => p.module === module) || {
      module, can_read: false, can_write: false, can_delete: false, can_approve: false,
    };
    const next = { ...current, [right]: on };
    if (right === "can_read" && !on) {
      // Nobody can change what they cannot see.
      next.can_write = next.can_delete = next.can_approve = false;
    } else if (on) next.can_read = true;
    onChange({
      ...value,
      permissions: [...value.permissions.filter((p) => p.module !== module), ...(next.can_read ? [next] : [])],
    });
  };

  return (
    <>
      <Field label="Role" hint={ROLES[value.role].description}>
        <select
          value={value.role}
          onChange={(e) => onChange({ ...defaultAccess(e.target.value as InvitableRole), locationIds: value.locationIds })}
          className={inputClass}
        >
          {(Object.keys(ROLES) as InvitableRole[])
            .filter((role) => role !== "admin" || isOwner)
            .map((role) => (
              <option key={role} value={role}>
                {ROLES[role].label}
              </option>
            ))}
        </select>
      </Field>

      {canScope && (
        <Field label="Works In">
          <select
            value={value.scope}
            onChange={(e) => onChange({ ...value, scope: e.target.value as MemberAccess["scope"] })}
            className={inputClass}
          >
            <option value="company_wide">Whole company</option>
            <option value="location_scoped">Only chosen locations</option>
          </select>
        </Field>
      )}

      {canScope && value.scope === "location_scoped" && (
        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
            Locations
          </legend>
          {shownLocations.length === 0 ? (
            <p className="text-xs text-neutral-400">
              This business has no locations yet, so choose Whole company if they need orders, stock or finance.
            </p>
          ) : (
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {shownLocations.map((location) => (
                <label key={location.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="accent-emerald-600"
                    checked={value.locationIds.includes(location.id)}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        locationIds: e.target.checked
                          ? [...value.locationIds, location.id]
                          : value.locationIds.filter((id) => id !== location.id),
                      })
                    }
                  />
                  {location.name}
                  {!location.isActive && " (closed)"}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}

      {value.role !== "admin" && (
        <table className="w-full text-xs">
          <caption className="text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
            Permissions
          </caption>
          <thead>
            <tr className="text-neutral-400">
              <td />
              {RIGHTS.map((right) => (
                <th key={right.key} scope="col" className="font-medium pb-1.5 px-1 text-center">
                  {right.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODULES.map((module) => (
              <tr key={module.id} className="border-t border-black/[0.05] dark:border-white/[0.07]">
                <th scope="row" className="py-2 text-left font-medium text-neutral-800 dark:text-neutral-200">
                  {module.label}
                </th>
                {RIGHTS.map((right) => (
                  <td key={right.key} className="text-center">
                    <input
                      type="checkbox"
                      aria-label={`${module.label}: ${right.label}`}
                      className="accent-emerald-600 w-4 h-4"
                      checked={value.permissions.find((p) => p.module === module.id)?.[right.key] || false}
                      onChange={(e) => setRight(module.id, right.key, e.target.checked)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
