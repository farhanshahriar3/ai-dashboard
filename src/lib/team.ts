import type { SupabaseClient } from "@supabase/supabase-js";
import { describeError, type SaveResult } from "@/lib/workspace";
import type { AppModule, CompanyMemberStatus, CompanyRole, MemberAccessScope } from "@/types/database";

export type InvitableRole = Exclude<CompanyRole, "owner">;

export interface ModulePermission {
  module: AppModule;
  can_read: boolean;
  can_write: boolean;
  can_delete: boolean;
  can_approve: boolean;
}

/** What somebody may see and do in the business. */
export interface MemberAccess {
  role: InvitableRole;
  scope: MemberAccessScope;
  locationIds: string[];
  permissions: ModulePermission[];
}

export interface TeamMemberDetails {
  user_id: string;
  full_name: string | null;
  email: string | null;
  job_title: string | null;
  role: CompanyRole;
  status: CompanyMemberStatus;
  access_scope: MemberAccessScope;
  joined_at: string | null;
  location_ids: string[];
  permissions: ModulePermission[];
}

export interface SentInvitation {
  id: string;
  email: string;
  role: InvitableRole;
  access_scope: MemberAccessScope;
  location_ids: string[];
  permissions: ModulePermission[];
  expires_at: string;
}

export interface MyInvitation {
  id: string;
  company_name: string;
  role: CompanyRole;
  invited_by_name: string | null;
  expires_at: string;
}

/** Parts of ASTRO that check permissions today, in plain words. */
export const MODULES: { id: AppModule; label: string }[] = [
  { id: "sales", label: "Products and sales channels" },
  { id: "orders", label: "Orders and deliveries" },
  { id: "customers", label: "Customers" },
  { id: "inventory", label: "Stock" },
  { id: "finance", label: "Finance" },
  { id: "analytics", label: "Analytics" },
  { id: "integrations", label: "Integrations" },
  { id: "projects", label: "Projects and tasks" },
];

export const ROLES: Record<InvitableRole, { label: string; description: string }> = {
  admin: { label: "Admin", description: "Sees and manages everything, except owners and other admins." },
  manager: { label: "Manager", description: "Runs their projects and locations, plus what you allow below." },
  accountant: { label: "Accountant", description: "Works across the whole company, on what you allow below." },
  employee: { label: "Employee", description: "Sees their own tasks, plus what you allow below." },
};

function allow(module: AppModule, write: boolean): ModulePermission {
  return { module, can_read: true, can_write: write, can_delete: false, can_approve: false };
}

/** A sensible start for each role. The person inviting can change all of it. */
export const DEFAULT_PERMISSIONS: Record<InvitableRole, ModulePermission[]> = {
  admin: [],
  manager: [
    allow("sales", false), allow("orders", true), allow("customers", true), allow("inventory", true),
    allow("projects", true),
  ],
  accountant: [allow("orders", false), allow("finance", true), allow("analytics", false)],
  employee: [],
};

async function call(supabase: SupabaseClient, name: string, args: Record<string, unknown>): Promise<SaveResult> {
  try {
    const { error } = await supabase.rpc(name, args);
    return error ? { ok: false, error: describeError(error) } : { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection and try again." };
  }
}

export async function loadTeam(supabase: SupabaseClient, companyId: string) {
  const [team, invitations] = await Promise.all([
    supabase.rpc("get_company_team", { p_company_id: companyId }),
    supabase
      .from("company_invitations")
      .select("id, email, role, access_scope, location_ids, permissions, expires_at")
      .eq("company_id", companyId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ]);
  const error = team.error || invitations.error;
  if (error) throw new Error(describeError(error));
  return {
    members: (team.data || []) as TeamMemberDetails[],
    invitations: (invitations.data || []) as SentInvitation[],
  };
}

const accessArgs = (access: MemberAccess) => ({
  p_role: access.role,
  p_access_scope: access.scope,
  p_location_ids: access.locationIds,
  p_permissions: access.permissions,
});

export const inviteMember = (supabase: SupabaseClient, companyId: string, email: string, access: MemberAccess) =>
  call(supabase, "invite_company_member", { p_company_id: companyId, p_email: email, ...accessArgs(access) });

export const revokeInvitation = (supabase: SupabaseClient, invitationId: string) =>
  call(supabase, "revoke_company_invitation", { p_invitation_id: invitationId });

export const updateMember = (supabase: SupabaseClient, companyId: string, userId: string, access: MemberAccess) =>
  call(supabase, "update_company_member", { p_company_id: companyId, p_user_id: userId, ...accessArgs(access) });

export const setMemberActive = (supabase: SupabaseClient, companyId: string, userId: string, active: boolean) =>
  call(supabase, "set_company_member_active", { p_company_id: companyId, p_user_id: userId, p_active: active });

export const removeMember = (supabase: SupabaseClient, companyId: string, userId: string) =>
  call(supabase, "remove_company_member", { p_company_id: companyId, p_user_id: userId });

export const transferOwnership = (supabase: SupabaseClient, companyId: string, userId: string) =>
  call(supabase, "transfer_company_ownership", { p_company_id: companyId, p_new_owner_user_id: userId });

/** The same for everyone: the invitation itself is found by the person's confirmed email. */
export function invitationLink(): string {
  return `${window.location.origin}/login?invited=1`;
}
