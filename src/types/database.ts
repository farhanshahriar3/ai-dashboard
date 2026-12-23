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

export type SalesChannelType =
  | "facebook_page"
  | "instagram"
  | "whatsapp"
  | "website"
  | "marketplace"
  | "pos"
  | "manual"
  | "other";

export type DataOrigin = "native" | "imported" | "synced";

export type SyncStatus = "none" | "synced" | "pending_push" | "conflict" | "error";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type PaymentStatus = "unpaid" | "partial" | "paid" | "refunded";

export type PaymentMethod =
  | "cod"
  | "cash"
  | "card"
  | "bank_transfer"
  | "mobile_wallet"
  | "other";

export type ShipmentStatus =
  | "pending"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "returned"
  | "failed";

export type InventoryMovementType =
  | "initial"
  | "purchase"
  | "sale"
  | "reservation"
  | "release"
  | "adjustment"
  | "transfer_in"
  | "transfer_out"
  | "return_restock";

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

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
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

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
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

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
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

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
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

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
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

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface ProjectMemberRow {
  id: string;
  company_id: string;
  project_id: string;
  user_id: string;
  created_at: string;
}

export interface SalesChannelRow {
  id: string;
  company_id: string;
  default_location_id: string | null;
  name: string;
  channel_type: SalesChannelType;
  external_handle: string | null;
  is_active: boolean;
  data_origin: DataOrigin;
  external_id: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface CategoryRow {
  id: string;
  company_id: string;
  parent_category_id: string | null;
  name: string;
  slug: string;
  is_active: boolean;
  data_origin: DataOrigin;
  external_id: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface ProductRow {
  id: string;
  company_id: string;
  category_id: string | null;
  name: string;
  sku_prefix: string | null;
  description: string | null;
  has_variants: boolean;
  is_active: boolean;
  data_origin: DataOrigin;
  external_id: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface ProductVariantRow {
  id: string;
  company_id: string;
  product_id: string;
  sku: string;
  title: string;
  attributes: Record<string, string>;
  cost_price: number;
  selling_price: number;
  currency: string;
  is_active: boolean;
  data_origin: DataOrigin;
  external_id: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface OrderRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  customer_id: string | null;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  currency: string;
  notes: string | null;
  ordered_at: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}

export interface InventoryBalanceRow {
  id: string;
  company_id: string;
  variant_id: string;
  location_id: string | null;
  on_hand: number;
  reserved: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ShipmentRow {
  id: string;
  company_id: string;
  order_id: string;
  courier_name: string;
  tracking_number: string | null;
  status: ShipmentStatus;
  cod_amount: number;
  delivery_fee: number;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  company_id: string;
  location_id: string | null;
  sales_channel_id: string | null;
  category: string;
  description: string | null;
  amount: number;
  currency: string;
  incurred_on: string;
  data_origin: DataOrigin;
  created_at: string;
  updated_at: string;
}

export interface BiSummary {
  total_orders: number;
  delivered_orders: number;
  returned_orders: number;
  gross_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  outstanding_cod: number;
  delivery_success_rate: number;
  return_rate: number;
}

export interface BiChannelMetric {
  channel_id: string | null;
  channel_name: string;
  channel_type: string;
  order_count: number;
  revenue: number;
}

export interface BiProductMetric {
  variant_id: string | null;
  item_title: string;
  sku: string | null;
  units_sold: number;
  revenue: number;
  gross_profit: number;
}
