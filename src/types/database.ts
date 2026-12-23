export type CompanyRole = "owner" | "admin" | "manager" | "accountant" | "employee";

export type CompanyMemberStatus = "pending" | "active" | "suspended";

export type MemberAccessScope = "company_wide" | "location_scoped";

export type AppModule =
  | "sales"
  | "orders"
  | "inventory"
  | "customers"
  | "finance"
  | "employees"
  | "analytics"
  | "integrations"
  | "projects";

export type LocationType =
  | "head_office"
  | "regional_office"
  | "retail_store"
  | "warehouse"
  | "other";

export type OperatingModel = "online_only" | "physical_retail" | "hybrid" | "enterprise";

export interface CompanySettings {
  operating_model?: OperatingModel;
  enabled_modules?: AppModule[];
  onboarding_completed?: boolean;
  [key: string]: unknown;
}

export interface ProfileRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  job_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  business_size: string | null;
  country: string | null;
  default_currency: string;
  timezone: string;
  settings?: CompanySettings;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyMemberRow {
  id: string;
  company_id: string;
  user_id: string;
  role: CompanyRole;
  status: CompanyMemberStatus;
  access_scope: MemberAccessScope;
  joined_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyMemberPermissionRow {
  id: string;
  company_id: string;
  user_id: string;
  module: AppModule;
  can_read: boolean;
  can_write: boolean;
  can_delete: boolean;
  can_approve: boolean;
  created_at: string;
  updated_at: string;
}

export interface LocationRow {
  id: string;
  company_id: string;
  parent_location_id: string | null;
  name: string;
  location_type: LocationType;
  address: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LocationMemberRow {
  id: string;
  company_id: string;
  location_id: string;
  user_id: string;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  company_id: string;
  location_id: string | null;
  name: string;
  description: string | null;
  status: string;
  priority: string;
  budget_amount: number | null;
  budget_currency: string | null;
  progress: number;
  start_date: string | null;
  due_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMemberRow {
  id: string;
  company_id: string;
  project_id: string;
  user_id: string;
  created_at: string;
}
