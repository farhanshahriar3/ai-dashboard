"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-field";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { formatDate, localDate } from "@/lib/utils";

/** Invitations waiting for the signed-in person. */
export function InvitationsModal() {
  const {
    myInvitations, isInvitationsOpen, setIsInvitationsOpen, answerInvitation, activeCompany, setIsOnboardingOpen,
  } = useDashboard();
  const { showToast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (id: string, companyName: string, accept: boolean) => {
    setBusyId(id);
    setError(null);
    const result = await answerInvitation(id, accept);
    setBusyId(null);
    if (!result.ok) setError(result.error || "Could not answer the invitation.");
    else if (accept) showToast("Welcome to the team", companyName);
  };

  return (
    <ModalWrapper
      isOpen={isInvitationsOpen && myInvitations.length > 0}
      onClose={() => setIsInvitationsOpen(false)}
      title="You Are Invited"
      description="Joining lets you work in that business with the access they chose for you."
      maxWidth="md"
    >
      <div className="space-y-4">
        {myInvitations.map((invitation) => (
          <div
            key={invitation.id}
            className="p-4 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] space-y-3 text-sm"
          >
            <p>
              <strong>{invitation.company_name}</strong>{" "}
              <span className="text-neutral-500 dark:text-neutral-400">
                as {invitation.role}
                {invitation.invited_by_name && `, invited by ${invitation.invited_by_name}`}. Open until{" "}
                {formatDate(localDate(new Date(invitation.expires_at)))}.
              </span>
            </p>
            <div className="flex gap-2">
              <Button
                variant="primary"
                size="sm"
                isLoading={busyId === invitation.id}
                disabled={busyId !== null}
                onClick={() => void answer(invitation.id, invitation.company_name, true)}
              >
                Join
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={busyId !== null}
                onClick={() => void answer(invitation.id, invitation.company_name, false)}
              >
                Decline
              </Button>
            </div>
          </div>
        ))}
        <FormError message={error} />
        {!activeCompany && (
          <button
            className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
            onClick={() => {
              setIsInvitationsOpen(false);
              setIsOnboardingOpen(true);
            }}
          >
            Create my own business instead
          </button>
        )}
      </div>
    </ModalWrapper>
  );
}
