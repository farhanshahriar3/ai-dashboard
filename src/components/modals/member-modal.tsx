"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FormError } from "@/components/ui/form-field";
import { MemberAccessFields } from "@/components/modals/member-access-fields";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  removeMember,
  setMemberActive,
  transferOwnership,
  updateMember,
  type InvitableRole,
  type MemberAccess,
  type TeamMemberDetails,
} from "@/lib/team";
import type { SaveResult } from "@/lib/workspace";

export function MemberModal({
  companyId,
  member,
  onChanged,
  onClose,
}: {
  companyId: string;
  member: TeamMemberDetails;
  onChanged: () => void;
  onClose: () => void;
}) {
  const { activeCompany, refreshCompanies } = useDashboard();
  const { showToast } = useToast();
  const [access, setAccess] = useState<MemberAccess>({
    role: member.role as InvitableRole, // owners are never opened here
    scope: member.access_scope,
    locationIds: member.location_ids,
    permissions: member.permissions,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = member.full_name || member.email || "This person";
  const isActive = member.status === "active";

  const run = async (action: () => Promise<SaveResult>, message: string) => {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) {
      setError(result.error || "Could not save the change.");
      return false;
    }
    showToast(message, name);
    onChanged();
    onClose();
    return true;
  };
  const supabase = getSupabaseBrowserClient();

  return (
    <ModalWrapper isOpen onClose={onClose} title={name} description={member.email || undefined} maxWidth="lg">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => updateMember(supabase, companyId, member.user_id, access), "Access updated");
        }}
      >
        {isActive ? (
          <MemberAccessFields value={access} onChange={setAccess} />
        ) : (
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            {member.status === "suspended"
              ? "This person is suspended and cannot open this business. Reactivate them to give back the access they had."
              : "This membership was never activated. Remove it and send an invitation instead."}
          </p>
        )}
        <FormError message={error} />

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <div className="mr-auto flex flex-wrap items-center gap-1">
            {member.status !== "pending" && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => setMemberActive(supabase, companyId, member.user_id, !isActive),
                    isActive ? "Suspended" : "Reactivated"
                  )
                }
              >
                {isActive ? "Suspend" : "Reactivate"}
              </Button>
            )}
            <ConfirmDelete
              label="Remove"
              question="Remove from this business? Their tasks become unassigned."
              onConfirm={async () => {
                await run(() => removeMember(supabase, companyId, member.user_id), "Removed from the team");
              }}
            />
            {isActive && activeCompany?.membership.role === "owner" && (
              <ConfirmDelete
                label="Make Owner"
                question="Give this person the business? You become an admin."
                onConfirm={async () => {
                  const done = await run(
                    () => transferOwnership(supabase, companyId, member.user_id),
                    "Ownership transferred"
                  );
                  // Your own role changed too.
                  if (done) await refreshCompanies();
                }}
              />
            )}
          </div>
          {isActive && (
            <Button type="submit" variant="primary" isLoading={busy}>
              Save Changes
            </Button>
          )}
        </div>
      </form>
    </ModalWrapper>
  );
}
