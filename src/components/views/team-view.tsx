"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CopyInvitationLink } from "@/components/ui/copy-invitation-link";
import { WorkspaceGate } from "@/components/ui/workspace-state";
import { InviteMemberModal } from "@/components/modals/invite-member-modal";
import { MemberModal } from "@/components/modals/member-modal";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadTeam, revokeInvitation, type SentInvitation, type TeamMemberDetails } from "@/lib/team";
import { cn, formatDate, initialsOf, localDate } from "@/lib/utils";
import type { TeamMember } from "@/types/dashboard";

const cardClass =
  "p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card";

export function TeamView() {
  const { activeCompany, workspaceStatus } = useDashboard();
  const role = activeCompany?.membership.role;
  const managesTeam = role === "owner" || role === "admin";

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Team Directory
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          {managesTeam
            ? `Who works at ${activeCompany?.company.name}, and what they can do.`
            : `Active members${activeCompany ? ` of ${activeCompany.company.name}` : ""}. The counts cover the work you can see.`}
        </p>
      </div>
      <WorkspaceGate>
        {/* Starts again for another business, so nothing carries over. */}
        {managesTeam && workspaceStatus === "ready" ? <ManagedTeam key={activeCompany?.company.id} /> : <Directory />}
      </WorkspaceGate>
    </div>
  );
}

function Directory() {
  const { team } = useDashboard();
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {team.map((member) => (
        <MemberCard key={member.id} person={member} subtitle={member.title || "No job title yet"} />
      ))}
    </div>
  );
}

function ManagedTeam() {
  const { activeCompany, supabaseUserId, team, reloadWorkspace } = useDashboard();
  const { showToast } = useToast();
  const companyId = activeCompany?.company.id || "";
  const isOwner = activeCompany?.membership.role === "owner";
  const [data, setData] = useState<{ members: TeamMemberDetails[]; invitations: SentInvitation[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<TeamMemberDetails | null>(null);
  const [inviting, setInviting] = useState<SentInvitation | "new" | null>(null);
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    try {
      const next = await loadTeam(getSupabaseBrowserClient(), companyId);
      if (request !== latestRequest.current) return;
      setData(next);
      setError(null);
    } catch (caught) {
      if (request !== latestRequest.current) return;
      setError(caught instanceof Error ? caught.message : "Could not load the team.");
    }
  }, [companyId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const handleRevoke = async (invitation: SentInvitation) => {
    const result = await revokeInvitation(getSupabaseBrowserClient(), invitation.id);
    if (result.ok) showToast("Invitation cancelled", invitation.email);
    else showToast("Could not cancel the invitation", result.error || "", "error");
    await reload();
  };

  if (!data) {
    return (
      <div className={cn(cardClass, "text-center text-sm text-neutral-500 space-y-3")}>
        <p role={error ? "alert" : "status"}>{error || "Loading the team…"}</p>
        {error && <Button onClick={() => void reload()}>Try Again</Button>}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="primary" onClick={() => setInviting("new")}>
        <UserPlus className="w-4 h-4 mr-1.5" />
        Invite Member
      </Button>
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          Could not refresh, so this may be out of date: {error}
        </p>
      )}

      {data.invitations.length > 0 && (
        <section className={cardClass}>
          <h2 className="text-sm font-bold mb-1">Open Invitations</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-3">
            Send them this link. It only lets in the people listed here, once they sign in with their email.
          </p>
          <CopyInvitationLink />
          <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800/60">
            {data.invitations.map((invitation) => {
              const expired = new Date(invitation.expires_at) <= new Date();
              const canChange = isOwner || invitation.role !== "admin";
              return (
                <li key={invitation.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium break-all">{invitation.email}</span>
                    <span className={cn("text-xs", expired ? "text-rose-600 dark:text-rose-400" : "text-neutral-400")}>
                      <span className="capitalize">{invitation.role}</span>
                      {expired ? ", expired" : `, open until ${formatDate(localDate(new Date(invitation.expires_at)))}`}
                    </span>
                  </span>
                  {canChange && (
                    <span className="flex gap-2">
                      {expired && (
                        <Button size="sm" onClick={() => setInviting(invitation)}>
                          Invite Again
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => void handleRevoke(invitation)}>
                        Cancel Invitation
                      </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {data.members.map((member) => {
          const name = member.full_name || member.email || "Unnamed member";
          const canManage =
            member.user_id !== supabaseUserId &&
            member.role !== "owner" &&
            (isOwner || member.role !== "admin");
          return (
            <MemberCard
              key={member.user_id}
              person={{
                id: member.user_id,
                name,
                title: member.job_title || "",
                initials: initialsOf(name),
                avatarBg: team.find((t) => t.id === member.user_id)?.avatarBg || "bg-neutral-200 text-neutral-700",
              }}
              subtitle={member.email || ""}
              badge={member.status === "active" ? member.role : member.status}
              onManage={canManage ? () => setEditing(member) : undefined}
            />
          );
        })}
      </div>

      {inviting && (
        <InviteMemberModal
          companyId={companyId}
          renew={inviting === "new" ? null : inviting}
          onSent={() => void reload()}
          onClose={() => setInviting(null)}
        />
      )}
      {editing && (
        <MemberModal
          companyId={companyId}
          member={editing}
          onChanged={() => {
            void reload();
            void reloadWorkspace();
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function MemberCard({
  person,
  subtitle,
  badge,
  onManage,
}: {
  person: TeamMember;
  subtitle: string;
  badge?: string;
  onManage?: () => void;
}) {
  const { tasks, projects } = useDashboard();
  const openTasks = tasks.filter((t) => !t.completed && t.assigneeId === person.id).length;
  const projectCount = projects.filter((p) => p.team.some((m) => m.id === person.id)).length;

  return (
    <div className={cardClass}>
      <div className="flex items-center gap-3 mb-3">
        <Avatar initials={person.initials} avatarBg={person.avatarBg} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">{person.name}</h3>
          <p className="text-xs text-neutral-400 truncate">{subtitle}</p>
        </div>
        {badge && (
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize",
              badge === "suspended" || badge === "pending"
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            )}
          >
            {badge}
          </span>
        )}
      </div>
      <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#1A2822] text-xs text-neutral-600 dark:text-neutral-300 flex justify-between">
        <span>
          {openTasks} open task{openTasks === 1 ? "" : "s"}
        </span>
        <span>
          {projectCount} project{projectCount === 1 ? "" : "s"}
        </span>
      </div>
      {onManage && (
        <Button size="sm" className="w-full mt-3" onClick={onManage}>
          Manage Access
        </Button>
      )}
    </div>
  );
}
