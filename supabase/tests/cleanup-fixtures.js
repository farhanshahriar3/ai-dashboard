const { dbQuery, dbScript } = require("./lib");

async function cleanupFixtures(state) {
  if (!state || !state.runId) {
    return { success: false, remaining: ["No fixture state"] };
  }

  const s = state.runId.replace(/'/g, "''");
  const slugPrefix = s.replace(/_/g, "-");
  const emailPrefix = s.replace(/_/g, "\\_");
  dbScript(`
      DELETE FROM public.company_invitations
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.tasks
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.calendar_events
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.project_members
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.projects
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.location_members
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.integration_audit_logs
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.sync_conflicts
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.integration_webhook_events
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.expenses
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.payments
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.shipments
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.inventory_movements
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.inventory_balances
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.order_items
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.orders
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.customers
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.product_variants
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.products
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.categories
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.integration_sync_runs
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.integration_connections
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.sales_channels
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.locations
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      DELETE FROM public.company_member_permissions
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );

      -- Skip the last-owner trigger for this transaction only. ALTER TABLE would
      -- lock the table and disturb other suites running at the same time.
      SET LOCAL session_replication_role = 'replica';
      DELETE FROM public.company_members
      WHERE company_id IN (
        SELECT id FROM public.companies
        WHERE slug LIKE '${slugPrefix}-%'
      );
      SET LOCAL session_replication_role = 'origin';

      DELETE FROM public.companies
      WHERE slug LIKE '${slugPrefix}-%';

      DELETE FROM auth.users
      WHERE email LIKE '${emailPrefix}\\_%@local.test' ESCAPE '\\';
  `);

  const remaining = dbQuery(`
    SELECT
      (SELECT count(*) FROM public.companies WHERE slug LIKE '${slugPrefix}-%') AS companies,
      (SELECT count(*) FROM auth.users WHERE email LIKE '${emailPrefix}\\_%@local.test' ESCAPE '\\') AS auth_users,
      (SELECT count(*) FROM public.locations WHERE name LIKE '${s}%') AS locations,
      (SELECT count(*) FROM public.projects WHERE name LIKE '${s}%') AS projects,
      (SELECT count(*) FROM public.company_members WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS company_members,
      (SELECT count(*) FROM public.orders WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS orders,
      (SELECT count(*) FROM public.inventory_balances WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS inventory_balances,
      (SELECT count(*) FROM public.integration_connections WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS integration_connections,
      (SELECT count(*) FROM public.expenses WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS expenses,
      (SELECT count(*) FROM public.sales_channels WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS sales_channels,
      (SELECT count(*) FROM public.products WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS products,
      (SELECT count(*) FROM public.product_variants WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS product_variants,
      (SELECT count(*) FROM public.company_member_permissions WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS company_member_permissions,
      (SELECT count(*) FROM public.location_members WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS location_members,
      (SELECT count(*) FROM public.project_members WHERE company_id IN (
        SELECT id FROM public.companies WHERE slug LIKE '${slugPrefix}-%'
      )) AS project_members,
      (SELECT count(*) FROM pg_trigger
       WHERE tgname = 'company_members_protect_last_owner'
         AND tgenabled = 'O') AS owner_trigger_enabled;
  `);

  const row = remaining[0] || {};
  const success =
    Number(row.companies || 0) === 0 &&
    Number(row.auth_users || 0) === 0 &&
    Number(row.locations || 0) === 0 &&
    Number(row.projects || 0) === 0 &&
    Number(row.company_members || 0) === 0 &&
    Number(row.sales_channels || 0) === 0 &&
    Number(row.orders || 0) === 0 &&
    Number(row.inventory_balances || 0) === 0 &&
    Number(row.expenses || 0) === 0 &&
    Number(row.integration_connections || 0) === 0 &&
    Number(row.products || 0) === 0 &&
    Number(row.product_variants || 0) === 0 &&
    Number(row.company_member_permissions || 0) === 0 &&
    Number(row.location_members || 0) === 0 &&
    Number(row.project_members || 0) === 0 &&
    Number(row.owner_trigger_enabled || 0) === 1;

  return { success, remaining: success ? [] : row };
}

module.exports = { cleanupFixtures };
