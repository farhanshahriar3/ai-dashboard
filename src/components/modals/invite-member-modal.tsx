"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { Field, FormError, inputClass } from "@/components/ui/form-field";
import { CopyInvitationLink } from "@/components/ui/copy-invitation-link";
import { defaultAccess, MemberAccessFields } from "@/components/modals/member-access-fields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { inviteMember, type MemberAccess, type SentInvitation } from "@/lib/team";

/** Sends an invitation. With `renew`, it starts from one that has expired. */
export function InviteMemberModal({
  companyId,
  renew,
  onSent,
  onClose,
}: {
  companyId: string;
  renew: SentInvitation | null;
  onSent: () => void;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(renew?.email || "");
  const [access, setAccess] = useState<MemberAccess>(
    renew
      ? {
          role: renew.role,
          scope: renew.access_scope,
          locationIds: renew.location_ids,
          permissions: renew.permissions,
        }
      : defaultAccess("employee")
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await inviteMember(getSupabaseBrowserClient(), companyId, email.trim(), access);
    setSaving(false);
    if (!result.ok) {
      setError(result.error || "Could not create the invitation.");
      return;
    }
    setSentTo(email.trim().toLowerCase());
    onSent();
  };

  if (sentTo) {
    return (
      <ModalWrapper isOpen onClose={onClose} title="Send This Link" maxWidth="md">
        <div className="space-y-4 text-sm">
          <p>
            ASTRO does not email the invitation, so send this link yourself, for example on WhatsApp. They have to sign
            in or create an account with <strong className="break-all">{sentTo}</strong>. It works for 7 days.
          </p>
          <CopyInvitationLink />
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      </ModalWrapper>
    );
  }

  return (
    <ModalWrapper
      isOpen
      onClose={onClose}
      title="Invite a Team Member"
      description="Choose what they can see and do. You can change it later."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email *" hint="Only someone who signs in with this email can join.">
          <input
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={inputClass}
          />
        </Field>
        <MemberAccessFields value={access} onChange={setAccess} />
        <FormError message={error} />
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={saving}>
            Create Invitation
          </Button>
        </div>
      </form>
    </ModalWrapper>
  );
}
