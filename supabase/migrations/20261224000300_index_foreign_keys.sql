BEGIN;

-- Purpose: index the foreign keys used when a parent row is deleted or when
-- records are filtered by location, channel or customer. Without them each
-- check reads the whole table. No behavior or RLS change.
-- created_by columns stay unindexed on purpose: they are never filtered on, and
-- profiles are rarely deleted, so the extra write cost is not worth it.
-- Tests: run-integrity-tests.js "Schema".

CREATE INDEX sales_channels_company_location_idx ON public.sales_channels (company_id, default_location_id);
CREATE INDEX categories_company_parent_idx ON public.categories (company_id, parent_category_id);
CREATE INDEX orders_company_location_idx ON public.orders (company_id, location_id);
CREATE INDEX orders_company_channel_idx ON public.orders (company_id, sales_channel_id);
CREATE INDEX orders_company_customer_idx ON public.orders (company_id, customer_id);
CREATE INDEX order_items_company_variant_idx ON public.order_items (company_id, variant_id);
CREATE INDEX inventory_balances_company_location_idx ON public.inventory_balances (company_id, location_id);
CREATE INDEX inventory_balances_company_variant_idx ON public.inventory_balances (company_id, variant_id);
CREATE INDEX inventory_movements_company_location_idx ON public.inventory_movements (company_id, location_id);
CREATE INDEX expenses_company_location_idx ON public.expenses (company_id, location_id);
CREATE INDEX expenses_company_channel_idx ON public.expenses (company_id, sales_channel_id);
CREATE INDEX integration_connections_company_channel_idx ON public.integration_connections (company_id, sales_channel_id);
CREATE INDEX integration_sync_runs_company_connection_idx ON public.integration_sync_runs (company_id, connection_id);
CREATE INDEX sync_conflicts_company_connection_idx ON public.sync_conflicts (company_id, connection_id);
CREATE INDEX integration_audit_logs_company_connection_idx ON public.integration_audit_logs (company_id, connection_id);

-- Identical to the index behind the UNIQUE (company_id, user_id, module) constraint.
DROP INDEX public.company_member_permissions_company_user_module_idx;

COMMIT;
