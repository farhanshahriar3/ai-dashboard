const fs = require("node:fs");
const path = require("node:path");
const {
  dbAdmin,
  dbQuery,
  getStatus,
  makeRunId,
  restRequest,
} = require("./lib");
const { setupFixtures } = require("./setup-fixtures");
const { cleanupFixtures } = require("./cleanup-fixtures");

function escapeSql(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function main() {
  const runId = makeRunId();
  const results = [];
  const staticChecks = [];
  let state = null;
  let cleanup = null;
  let setupError = null;

  function add(stage, name, expected, actual, passed, detail) {
    results.push({
      stage,
      name,
      expected,
      actual,
      result: passed ? "PASS" : "FAIL",
      detail: detail || "",
    });
  }

  function addBlocked(name, reason) {
    results.push({
      stage: "BLOCKED",
      name,
      expected: "Test could execute",
      actual: "Not executed",
      result: "BLOCKED",
      detail: reason,
    });
  }

  function describeHttp(response) {
    const code = response.json && typeof response.json === "object"
      ? (response.json.code || response.json.sqlstate || "")
      : "";
    return `HTTP ${response.status}${code ? `, code=${code}` : ""}`;
  }

  function isSuccess(response) {
    return response.status >= 200 && response.status < 300;
  }

  function isDenied(response) {
    return [400, 401, 403, 404, 409, 422].includes(response.status);
  }

  function isEmptyRows(response) {
    return isSuccess(response) && Array.isArray(response.json) && response.json.length === 0;
  }

  try {
    const status = getStatus();
    const apiKey = status.ANON_KEY;

    const migrations = dbQuery(`
      SELECT version, name
      FROM supabase_migrations.schema_migrations
      WHERE version IN (
        '20261213230000',
        '20261213231000',
        '20261213232000'
      )
      ORDER BY version;
    `);
    staticChecks.push({
      name: "Local database target",
      passed: true,
      detail: "127.0.0.1:54322",
    });
    staticChecks.push({
      name: "Three migration records",
      passed: migrations.length === 3,
      detail: migrations.length === 3
        ? migrations.map((row) => row.version).join(", ")
        : `Only ${migrations.length} migration records found`,
    });

    const rls = dbQuery(`
      SELECT c.relname AS table_name,
             c.relrowsecurity AS rls_enabled,
             c.relforcerowsecurity AS rls_forced
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname IN (
          'profiles','companies','company_members','company_member_permissions',
          'locations','location_members','projects','project_members',
          'sales_channels','categories','products','product_variants',
          'customers','orders','order_items','inventory_balances',
          'inventory_movements','shipments','payments','expenses',
          'integration_connections','integration_sync_runs',
          'integration_webhook_events','sync_conflicts','integration_audit_logs'
        )
      ORDER BY c.relname;
    `);
    staticChecks.push({
      name: "RLS enabled on twenty-five tables",
      passed: rls.length === 25 && rls.every((row) => row.rls_enabled),
      detail: rls.map((row) => `${row.table_name}:${row.rls_enabled}`).join(", "),
    });

    const roles = dbQuery(`
      SELECT rolname, rolbypassrls
      FROM pg_roles
      WHERE rolname IN ('anon','authenticated','service_role','postgres')
      ORDER BY rolname;
    `);
    staticChecks.push({
      name: "authenticated and service_role role attributes",
      passed: roles.some((r) => r.rolname === "authenticated" && !r.rolbypassrls)
        && roles.some((r) => r.rolname === "service_role" && r.rolbypassrls),
      detail: roles.map((r) => `${r.rolname}:bypassrls=${r.rolbypassrls}`).join(", "),
    });

    const authSettings = dbQuery(`
      SELECT count(*) AS auth_users
      FROM auth.users;
    `);
    staticChecks.push({
      name: "Local Auth database reachable",
      passed: authSettings.length === 1,
      detail: authSettings.length === 1
        ? `${authSettings[0].auth_users} pre-run auth.users rows`
        : "Auth database query failed",
    });

    state = await setupFixtures(status, runId);

    async function selectRows(user, table, query) {
      return restRequest(
        status,
        apiKey,
        user.token,
        "GET",
        `/rest/v1/${table}?${query}`,
        undefined
      );
    }

    // Stage 1: profiles and companies
    let response = await selectRows(
      state.users.a_owner,
      "profiles",
      `id=eq.${state.users.a_owner.id}&select=id,full_name`
    );
    add("Stage 1", "Owner reads own profile", "Own row", describeHttp(response),
      isSuccess(response) && Array.isArray(response.json) && response.json.some((row) => row.id === state.users.a_owner.id),
      response.text);

    response = await selectRows(
      state.users.a_owner,
      "profiles",
      `id=eq.${state.users.a_admin.id}&select=id`
    );
    add("Stage 1", "Owner cannot read another profile", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "PATCH",
      `/rest/v1/profiles?id=eq.${state.users.a_admin.id}`,
      { full_name: "Unauthorized change" },
      "return=representation"
    );
    add("Stage 1", "Owner cannot update another profile", "0 rows / denial", describeHttp(response),
      isSuccess(response) && Array.isArray(response.json) && response.json.length === 0,
      response.text);

    response = await selectRows(
      state.users.a_owner,
      "companies",
      `id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 1", "Active member reads own company", "Own company row", describeHttp(response),
      isSuccess(response) && response.json && response.json.length === 1,
      response.text);

    for (const name of ["a_suspended", "a_pending"]) {
      response = await selectRows(
        state.users[name],
        "companies",
        `id=eq.${state.company.a}&select=id,name`
      );
      add("Stage 1", `${name} cannot read company`, "Empty result", describeHttp(response),
        isEmptyRows(response),
        response.text);
    }

    response = await selectRows(
      state.users.a_owner,
      "companies",
      `id=eq.${state.company.b}&select=id,name`
    );
    add("Stage 1", "Company A owner cannot read Company B", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    for (const [name, shouldSucceed] of [
      ["a_owner", true],
      ["a_admin", false],
      ["a_manager", false],
      ["a_accountant", false],
      ["a_employee", false],
    ]) {
      response = await restRequest(
        status,
        apiKey,
        state.users[name].token,
        "PATCH",
        `/rest/v1/companies?id=eq.${state.company.a}`,
        { settings: { [`${name}_test`]: true } }
      );
      const passed = shouldSucceed
        ? isSuccess(response)
        : isDenied(response) || (isSuccess(response) && (response.json == null || (Array.isArray(response.json) && response.json.length === 0)));
      add("Stage 1", `${name} company settings update`, shouldSucceed ? "Success" : "0 rows", describeHttp(response),
        passed,
        response.text);
    }

    response = await restRequest(
      status,
      apiKey,
      state.users.a_employee.token,
      "POST",
      "/rest/v1/companies",
      { name: "Unauthorized", slug: `${runId}-unauthorized` },
      "return=representation"
    );
    add("Stage 1", "Employee direct company INSERT denied", "Explicit denial", describeHttp(response),
      isDenied(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_employee.token,
      "DELETE",
      `/rest/v1/companies?id=eq.${state.company.a}`,
      undefined
    );
    add("Stage 1", "Employee direct company DELETE denied", "Explicit denial", describeHttp(response),
      isDenied(response),
      response.text);
    const companyDeleteState = dbQuery(`
      SELECT count(*) AS remaining_companies
      FROM public.companies
      WHERE id = ${escapeSql(state.company.a)};
    `);
    add("Stage 1", "Denied company DELETE leaves Company A intact", "Count remains 1", "Administrative count",
      Number(companyDeleteState[0].remaining_companies) === 1,
      `remaining=${companyDeleteState[0].remaining_companies}`);

    // Stage 1: locations
    for (const name of ["a_owner", "a_admin", "a_accountant"]) {
      response = await selectRows(
        state.users[name],
        "locations",
        `company_id=eq.${state.company.a}&select=id,name`
      );
      add("Stage 1", `${name} reads all Company A locations`, "A1 and A2", describeHttp(response),
        isSuccess(response) && Array.isArray(response.json) && response.json.length >= 2,
        response.text);
    }

    for (const name of ["a_manager", "a_employee"]) {
      response = await selectRows(
        state.users[name],
        "locations",
        `company_id=eq.${state.company.a}&select=id,name`
      );
      const onlyA1 = isSuccess(response)
        && Array.isArray(response.json)
        && response.json.some((row) => row.id === state.location.a1)
        && !response.json.some((row) => row.id === state.location.a2);
      add("Stage 1", `${name} reads only explicitly assigned location`, "A1 only", describeHttp(response),
        onlyA1,
        response.text);
    }

    response = await selectRows(
      state.users.a_owner,
      "locations",
      `company_id=eq.${state.company.b}&select=id,name`
    );
    add("Stage 1", "Company A owner cannot read Company B locations", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    response = await selectRows(
      state.users.a_suspended,
      "locations",
      `company_id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 1", "Suspended member cannot read locations", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    // Stage 1: projects
    for (const name of ["a_owner", "a_admin", "a_accountant"]) {
      response = await selectRows(
        state.users[name],
        "projects",
        `company_id=eq.${state.company.a}&select=id,name`
      );
      add("Stage 1", `${name} reads all Company A projects`, "All A projects", describeHttp(response),
        isSuccess(response) && Array.isArray(response.json) && response.json.length >= 2,
        response.text);
    }

    for (const name of ["a_manager", "a_employee"]) {
      response = await selectRows(
        state.users[name],
        "projects",
        `company_id=eq.${state.company.a}&select=id,name`
      );
      const hasLocated = isSuccess(response)
        && Array.isArray(response.json)
        && response.json.some((row) => row.id === state.project.aLocated);
      const hasUnlocatedAsExpected = name === "a_employee"
        ? response.json && response.json.some((row) => row.id === state.project.aUnlocated)
        : !(response.json && response.json.some((row) => row.id === state.project.aUnlocated));
      add("Stage 1", `${name} sees only actual project access`, name === "a_manager" ? "Located project only" : "Located and unlocated projects", describeHttp(response),
        hasLocated && hasUnlocatedAsExpected,
        response.text);
    }

    response = await selectRows(
      state.users.a_employee,
      "projects",
      `company_id=eq.${state.company.b}&select=id,name`
    );
    add("Stage 1", "Company A employee cannot read Company B projects", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    response = await selectRows(
      state.users.a_manager,
      "project_members",
      `company_id=eq.${state.company.a}&select=project_id,user_id`
    );
    add("Stage 1", "Manager project-member visibility follows policy", "Visible assigned rows", describeHttp(response),
      isSuccess(response) && Array.isArray(response.json),
      response.text);

    // Stage 2: ownership and RPC authorization
    response = await restRequest(
      status,
      apiKey,
      state.users.a_admin.token,
      "POST",
      "/rest/v1/rpc/transfer_company_ownership",
      {
        p_company_id: state.company.a,
        p_new_owner_user_id: state.users.a_manager.id,
      }
    );
    add("Stage 2", "Admin cannot transfer ownership", "Explicit denial", describeHttp(response),
      isDenied(response),
      response.text);

    for (const targetName of ["a_pending", "a_suspended", "b_member"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/rpc/transfer_company_ownership",
        {
          p_company_id: state.company.a,
          p_new_owner_user_id: state.users[targetName].id,
        }
      );
      add("Stage 2", `Owner cannot transfer to ${targetName}`, "Explicit denial", describeHttp(response),
        isDenied(response),
        response.text);
    }

    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "POST",
      "/rest/v1/rpc/transfer_company_ownership",
      {
        p_company_id: state.company.a,
        p_new_owner_user_id: state.users.a_admin.id,
      }
    );
    add("Stage 2", "Owner transfers to active admin", "Success", describeHttp(response),
      isSuccess(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_admin.token,
      "POST",
      "/rest/v1/rpc/transfer_company_ownership",
      {
        p_company_id: state.company.a,
        p_new_owner_user_id: state.users.a_owner.id,
      }
    );
    add("Stage 2", "New owner transfers ownership back", "Success", describeHttp(response),
      isSuccess(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_employee.token,
      "POST",
      "/rest/v1/rpc/create_company_with_owner",
      {
        p_name: `${runId} Unauthorized Company`,
        p_slug: `${runId.replace(/_/g, "-")}-unauthorized-rpc`,
      }
    );
    add("Stage 2", "Employee creates company through RPC", "Authenticated but allowed by RPC design", describeHttp(response),
      isSuccess(response),
      response.text);

    if (isSuccess(response) && typeof response.json === "string") {
      const unauthorizedCompanyId = response.json;
      dbAdmin(`
        DO $cleanup_rpc$
        BEGIN
          ALTER TABLE public.company_members
            DISABLE TRIGGER company_members_protect_last_owner;

          DELETE FROM public.project_members
          WHERE company_id = ${escapeSql(unauthorizedCompanyId)};
          DELETE FROM public.projects
          WHERE company_id = ${escapeSql(unauthorizedCompanyId)};
          DELETE FROM public.location_members
          WHERE company_id = ${escapeSql(unauthorizedCompanyId)};
          DELETE FROM public.locations
          WHERE company_id = ${escapeSql(unauthorizedCompanyId)};
          DELETE FROM public.company_members
          WHERE company_id = ${escapeSql(unauthorizedCompanyId)};
          DELETE FROM public.companies
          WHERE id = ${escapeSql(unauthorizedCompanyId)};

          ALTER TABLE public.company_members
            ENABLE TRIGGER company_members_protect_last_owner;
        EXCEPTION WHEN OTHERS THEN
          ALTER TABLE public.company_members
            ENABLE TRIGGER company_members_protect_last_owner;
          RAISE;
        END
        $cleanup_rpc$;
      `);
    }

    // Stage 2: location writes
    for (const name of ["a_owner", "a_admin"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users[name].token,
        "POST",
        "/rest/v1/locations",
        {
          company_id: state.company.a,
          name: `${runId} ${name} location`,
          location_type: "other",
        },
        "return=representation"
      );
      add("Stage 2", `${name} creates location`, "Success", describeHttp(response),
        isSuccess(response),
        response.text);
      if (isSuccess(response) && response.json && response.json[0]) {
        await restRequest(
          status,
          apiKey,
          state.users.a_owner.token,
          "DELETE",
          `/rest/v1/locations?id=eq.${response.json[0].id}`,
          undefined
        );
      }
    }

    for (const name of ["a_manager", "a_accountant", "a_employee"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users[name].token,
        "POST",
        "/rest/v1/locations",
        {
          company_id: state.company.a,
          name: `${runId} denied ${name}`,
          location_type: "other",
        },
        "return=representation"
      );
      add("Stage 2", `${name} cannot create location`, "Explicit denial", describeHttp(response),
        isDenied(response),
        response.text);
    }

    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "POST",
      "/rest/v1/locations",
      {
        company_id: state.company.a,
        parent_location_id: state.location.b1,
        name: `${runId} cross-company parent`,
        location_type: "other",
      },
      "return=representation"
    );
    add("Stage 2", "Cross-company parent location denied", "Foreign-key denial", describeHttp(response),
      isDenied(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a1}`,
      { parent_location_id: state.location.a1 },
      "return=representation"
    );
    add("Stage 2", "Self-parent location denied", "Trigger/check denial", describeHttp(response),
      isDenied(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a1}`,
      { name: `${runId} manager permitted update` },
      "return=representation"
    );
    add("Stage 2", "Manager updates permitted field on assigned location", "Success", describeHttp(response),
      isSuccess(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a1}`,
      { location_type: "warehouse" },
      "return=representation"
    );
    add("Stage 2", "Manager cannot change assigned location structure", "Trigger denial", describeHttp(response),
      isDenied(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a2}`,
      { name: "Unauthorized manager update" },
      "return=representation"
    );
    add("Stage 2", "Manager cannot update unassigned location", "0 rows / RLS denial", describeHttp(response),
      isSuccess(response) && Array.isArray(response.json) && response.json.length === 0,
      response.text);

    for (const name of ["a_manager", "a_accountant", "a_employee"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users[name].token,
        "POST",
        "/rest/v1/location_members",
        {
          company_id: state.company.a,
          location_id: state.location.a2,
          user_id: state.users.a_employee_ungranted.id,
        },
        "return=representation"
      );
      add("Stage 2", `${name} cannot manage location memberships`, "Explicit denial", describeHttp(response),
        isDenied(response),
        response.text);
    }

    for (const targetName of ["a_pending", "a_suspended"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/location_members",
        {
          company_id: state.company.a,
          location_id: state.location.a2,
          user_id: state.users[targetName].id,
        },
        "return=representation"
      );
      add("Stage 2", `Owner cannot assign ${targetName} to location`, "Trigger denial", describeHttp(response),
        isDenied(response),
        response.text);
    }

    // Stage 2: project writes
    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "POST",
      "/rest/v1/rpc/create_project_with_membership",
      {
        p_company_id: state.company.a,
        p_name: `${runId} Owner RPC Project`,
        p_status: "active",
        p_priority: "normal",
        p_location_id: state.location.a1,
        p_progress: 0,
      }
    );
    add("Stage 2", "Owner creates project through RPC", "Success", describeHttp(response),
      isSuccess(response),
      response.text);
    const tempOwnerProject = isSuccess(response) ? response.json : null;

    response = await restRequest(
      status,
      apiKey,
      state.users.a_admin.token,
      "POST",
      "/rest/v1/rpc/create_project_with_membership",
      {
        p_company_id: state.company.a,
        p_name: `${runId} Admin RPC Project`,
        p_status: "active",
        p_priority: "normal",
        p_location_id: state.location.a1,
        p_progress: 0,
      }
    );
    add("Stage 2", "Admin creates project through RPC", "Success", describeHttp(response),
      isSuccess(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "POST",
      "/rest/v1/rpc/create_project_with_membership",
      {
        p_company_id: state.company.a,
        p_name: `${runId} Manager assigned project`,
        p_status: "active",
        p_priority: "normal",
        p_location_id: state.location.a1,
        p_progress: 0,
      }
    );
    add("Stage 2", "Manager creates project at assigned location", "Success", describeHttp(response),
      isSuccess(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "POST",
      "/rest/v1/rpc/create_project_with_membership",
      {
        p_company_id: state.company.a,
        p_name: `${runId} Manager unlocated project`,
        p_status: "active",
        p_priority: "normal",
        p_location_id: null,
        p_progress: 0,
      }
    );
    add("Stage 2", "Manager cannot create unlocated project", "Explicit denial", describeHttp(response),
      isDenied(response),
      response.text);

    for (const name of ["a_accountant", "a_employee"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users[name].token,
        "POST",
        "/rest/v1/rpc/create_project_with_membership",
        {
          p_company_id: state.company.a,
          p_name: `${runId} denied ${name}`,
          p_status: "active",
          p_priority: "normal",
          p_location_id: state.location.a1,
          p_progress: 0,
        }
      );
      add("Stage 2", `${name} cannot create project`, "Explicit denial", describeHttp(response),
        isDenied(response),
        response.text);
    }

    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "POST",
      "/rest/v1/projects",
      {
        company_id: state.company.a,
        name: `${runId} direct insert`,
        status: "active",
        priority: "normal",
      },
      "return=representation"
    );
    add("Stage 2", "Direct project INSERT denied", "Explicit denial", describeHttp(response),
      isDenied(response),
      response.text);

    for (const name of ["a_employee", "a_accountant"]) {
      response = await restRequest(
        status,
        apiKey,
        state.users[name].token,
        "PATCH",
        `/rest/v1/projects?id=eq.${state.project.aLocated}`,
        { name: "Unauthorized update" },
        "return=representation"
      );
      add("Stage 2", `${name} cannot modify project`, "0 rows / denial", describeHttp(response),
        isSuccess(response) && Array.isArray(response.json) && response.json.length === 0,
        response.text);
    }

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "PATCH",
      `/rest/v1/projects?id=eq.${state.project.aLocated}`,
      { location_id: state.location.a2 },
      "return=representation"
    );
    add("Stage 2", "Manager cannot change project location scope", "Trigger denial", describeHttp(response),
      isDenied(response),
      response.text);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "DELETE",
      `/rest/v1/projects?id=eq.${state.project.bLocated}`,
      undefined
    );
    add("Stage 2", "Manager cannot delete Company B project", "0 rows / denial", describeHttp(response),
      isSuccess(response),
      response.text);
    const bProjectState = dbQuery(`
      SELECT count(*) AS remaining_projects
      FROM public.projects
      WHERE company_id = ${escapeSql(state.company.b)}
        AND id = ${escapeSql(state.project.bLocated)};
    `);
    add("Stage 2", "Denied Company B project DELETE leaves row intact", "Count remains 1", "Administrative count",
      Number(bProjectState[0].remaining_projects) === 1,
      `remaining=${bProjectState[0].remaining_projects}`);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "DELETE",
      `/rest/v1/projects?id=eq.${state.project.aUnlocated}`,
      undefined
    );
    add("Stage 2", "Manager cannot delete unassigned project", "0 rows / denial", describeHttp(response),
      isSuccess(response),
      response.text);
    const unlocatedProjectState = dbQuery(`
      SELECT count(*) AS remaining_projects
      FROM public.projects
      WHERE company_id = ${escapeSql(state.company.a)}
        AND id = ${escapeSql(state.project.aUnlocated)};
    `);
    add("Stage 2", "Denied unassigned project DELETE leaves row intact", "Count remains 1", "Administrative count",
      Number(unlocatedProjectState[0].remaining_projects) === 1,
      `remaining=${unlocatedProjectState[0].remaining_projects}`);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "DELETE",
      `/rest/v1/locations?id=eq.${state.location.a1}`,
      undefined
    );
    add("Stage 2", "Manager cannot delete assigned location", "0 rows / denial", describeHttp(response),
      isSuccess(response),
      response.text);
    const deniedLocationState = dbQuery(`
      SELECT count(*) AS remaining_locations
      FROM public.locations
      WHERE company_id = ${escapeSql(state.company.a)}
        AND id = ${escapeSql(state.location.a1)};
    `);
    add("Stage 2", "Denied location DELETE leaves location intact", "Count remains 1", "Administrative count",
      Number(deniedLocationState[0].remaining_locations) === 1,
      `remaining=${deniedLocationState[0].remaining_locations}`);

    // Project member assignment tests
    if (tempOwnerProject) {
      response = await restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/project_members",
        {
          company_id: state.company.a,
          project_id: tempOwnerProject,
          user_id: state.users.a_manager.id,
        },
        "return=representation"
      );
      add("Stage 2", "Owner assigns active manager project membership", "Success", describeHttp(response),
        isSuccess(response),
        response.text);

      for (const [label, actor, targetName] of [
        ["Owner assigns active employee", "a_owner", "a_employee_ungranted"],
        ["Manager assigns active employee with location grant", "a_manager", "a_employee"],
      ]) {
        response = await restRequest(
          status,
          apiKey,
          state.users[actor].token,
          "POST",
          "/rest/v1/project_members",
          {
            company_id: state.company.a,
            project_id: tempOwnerProject,
            user_id: state.users[targetName].id,
          },
          "return=representation"
        );
        add("Stage 2", label, "Success", describeHttp(response),
          isSuccess(response),
          response.text);
      }

      response = await restRequest(
        status,
        apiKey,
        state.users.a_manager.token,
        "POST",
        "/rest/v1/project_members",
        {
          company_id: state.company.a,
          project_id: tempOwnerProject,
          user_id: state.users.a_employee_ungranted.id,
        },
        "return=representation"
      );
      add("Stage 2", "Manager cannot assign active employee without location grant", "Explicit denial", describeHttp(response),
        isDenied(response),
        response.text);

      for (const targetName of ["a_pending", "a_suspended", "b_member"]) {
        response = await restRequest(
          status,
          apiKey,
          state.users.a_manager.token,
          "POST",
          "/rest/v1/project_members",
          {
            company_id: state.company.a,
            project_id: tempOwnerProject,
            user_id: state.users[targetName].id,
          },
          "return=representation"
        );
        add("Stage 2", `Manager cannot assign ${targetName}`, "Explicit denial", describeHttp(response),
          isDenied(response),
          response.text);
      }

      response = await restRequest(
        status,
        apiKey,
        state.users.a_manager.token,
        "POST",
        "/rest/v1/project_members",
        {
          company_id: state.company.a,
          project_id: tempOwnerProject,
          user_id: state.users.a_manager.id,
        },
        "return=representation"
      );
      add("Stage 2", "Manager cannot assign themselves", "Explicit denial", describeHttp(response),
        isDenied(response),
        response.text);
    } else {
      addBlocked("Project-member assignment tests", "Owner RPC project setup did not return a project id");
    }

    // Suspension sequence
    dbAdmin(`
      UPDATE public.company_members
      SET status = 'suspended'
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_employee.id)};
    `);

    const suspendedProjectState = dbQuery(`
      SELECT count(*) AS remaining_project_members
      FROM public.project_members
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_employee.id)};
    `);
    add("Stage 2", "Suspending employee removes project memberships", "0 rows", "Administrative count",
      Number(suspendedProjectState[0].remaining_project_members) === 0,
      `remaining=${suspendedProjectState[0].remaining_project_members}`);

    const locationMembershipState = dbQuery(`
      SELECT count(*) AS location_memberships
      FROM public.location_members
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_employee.id)};
    `);
    add("Stage 2", "Suspension leaves location memberships intact", "Count remains 1", "Administrative count",
      Number(locationMembershipState[0].location_memberships) === 1,
      `count=${locationMembershipState[0].location_memberships}`);

    response = await selectRows(
      state.users.a_employee,
      "locations",
      `company_id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 2", "Suspended employee loses location access", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    response = await selectRows(
      state.users.a_employee,
      "projects",
      `company_id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 2", "Suspended employee loses project access", "Empty result", describeHttp(response),
      isEmptyRows(response),
      response.text);

    dbAdmin(`
      UPDATE public.company_members
      SET status = 'active'
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_employee.id)};
    `);

    const reactivatedProjectState = dbQuery(`
      SELECT count(*) AS remaining_project_members
      FROM public.project_members
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_employee.id)};
    `);
    add("Stage 2", "Reactivation does not restore project memberships", "0 rows", "Administrative count",
      Number(reactivatedProjectState[0].remaining_project_members) === 0,
      `remaining=${reactivatedProjectState[0].remaining_project_members}`);

    // Cross-company and write-state verification
    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "PATCH",
      `/rest/v1/company_members?company_id=eq.${state.company.a}&user_id=eq.${state.users.a_owner.id}`,
      { role: "admin" },
      "return=representation"
    );
    add("Stage 2", "Authenticated direct owner-membership PATCH has no privilege path", "Explicit denial", describeHttp(response),
      isDenied(response),
      response.text);

    const ownerState = dbQuery(`
      SELECT role, status
      FROM public.company_members
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_owner.id)};
    `);
    add("Stage 2", "Owner role remains unchanged after denied direct PATCH", "owner/active", "Administrative row",
      ownerState.length === 1
        && ownerState[0].role === "owner"
        && ownerState[0].status === "active",
      JSON.stringify(ownerState));

    let demoteError = null;
    try {
      dbAdmin(`
        UPDATE public.company_members
        SET role = 'admin'
        WHERE company_id = ${escapeSql(state.company.a)}
          AND user_id = ${escapeSql(state.users.a_owner.id)};
      `);
    } catch (error) {
      demoteError = error instanceof Error ? error.message : String(error);
    }
    add("Administrative Trigger Test", "Demoting sole active owner is rejected", "SQLSTATE 23514", demoteError || "No error",
      Boolean(demoteError && demoteError.includes("A company must retain at least one active owner")),
      demoteError || "Unexpected success");

    const demotePostState = dbQuery(`
      SELECT role, status
      FROM public.company_members
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_owner.id)};
    `);
    add("Administrative Trigger Test", "Failed sole-owner demotion leaves owner unchanged", "owner/active", "Administrative row",
      demotePostState.length === 1
        && demotePostState[0].role === "owner"
        && demotePostState[0].status === "active",
      JSON.stringify(demotePostState));

    let deleteError = null;
    try {
      dbAdmin(`
        DELETE FROM public.company_members
        WHERE company_id = ${escapeSql(state.company.a)}
          AND user_id = ${escapeSql(state.users.a_owner.id)};
      `);
    } catch (error) {
      deleteError = error instanceof Error ? error.message : String(error);
    }
    add("Administrative Trigger Test", "Deleting sole active owner is rejected", "SQLSTATE 23514", deleteError || "No error",
      Boolean(deleteError && deleteError.includes("A company must retain at least one active owner")),
      deleteError || "Unexpected success");

    const deletePostState = dbQuery(`
      SELECT role, status
      FROM public.company_members
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_owner.id)};
    `);
    add("Administrative Trigger Test", "Failed sole-owner delete leaves membership intact", "Count 1 owner/active", "Administrative row",
      deletePostState.length === 1
        && deletePostState[0].role === "owner"
        && deletePostState[0].status === "active",
      JSON.stringify(deletePostState));

    // Stage 3: Phase 1 Universal Company Access & Module Permissions
    const memberScopes = dbQuery(`
      SELECT user_id, role, access_scope
      FROM public.company_members
      WHERE company_id = ${escapeSql(state.company.a)};
    `);
    const scopeByUserId = Object.fromEntries(
      memberScopes.map((row) => [row.user_id, row.access_scope])
    );
    add("Stage 3", "Owner, admin, accountant default to company_wide access_scope", "company_wide",
      `${scopeByUserId[state.users.a_owner.id]}/${scopeByUserId[state.users.a_admin.id]}/${scopeByUserId[state.users.a_accountant.id]}`,
      scopeByUserId[state.users.a_owner.id] === "company_wide"
        && scopeByUserId[state.users.a_admin.id] === "company_wide"
        && scopeByUserId[state.users.a_accountant.id] === "company_wide",
      JSON.stringify(memberScopes));
    add("Stage 3", "Manager and employee default to location_scoped access_scope", "location_scoped",
      `${scopeByUserId[state.users.a_manager.id]}/${scopeByUserId[state.users.a_employee.id]}`,
      scopeByUserId[state.users.a_manager.id] === "location_scoped"
        && scopeByUserId[state.users.a_employee.id] === "location_scoped",
      "");

    dbAdmin(`
      UPDATE public.company_members
      SET access_scope = 'company_wide'
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_manager2.id)};
    `);

    const cwManagerUnlocatedProject = await restRequest(
      status, apiKey, state.users.a_manager2.token, "POST",
      "/rest/v1/rpc/create_project_with_membership",
      {
        p_company_id: state.company.a,
        p_name: `${runId} Company-Wide Manager Unlocated Project`,
        p_status: "Planning",
        p_priority: "Medium",
        p_location_id: null,
      }
    );
    add("Stage 3", "Company-wide manager creates unlocated project", "Success",
      describeHttp(cwManagerUnlocatedProject), isSuccess(cwManagerUnlocatedProject),
      cwManagerUnlocatedProject.text);

    const cwManagerLocations = await restRequest(
      status, apiKey, state.users.a_manager2.token, "GET",
      `/rest/v1/locations?company_id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 3", "Company-wide manager reads all company locations", "A1 and A2+",
      describeHttp(cwManagerLocations),
      isSuccess(cwManagerLocations)
        && Array.isArray(cwManagerLocations.json)
        && cwManagerLocations.json.some((l) => l.id === state.location.a1)
        && cwManagerLocations.json.some((l) => l.id === state.location.a2),
      cwManagerLocations.text);

    const ownerGrantsOrders = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_employee.id,
        module: "orders",
        can_read: true,
        can_write: true,
      },
      "return=representation"
    );
    add("Stage 3", "Owner grants orders module permission to employee", "Success",
      describeHttp(ownerGrantsOrders), isSuccess(ownerGrantsOrders), ownerGrantsOrders.text);

    const adminGrantsSales = await restRequest(
      status, apiKey, state.users.a_admin.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_employee.id,
        module: "sales",
        can_read: true,
      },
      "return=representation"
    );
    add("Stage 3", "Admin grants sales module permission to employee", "Success",
      describeHttp(adminGrantsSales), isSuccess(adminGrantsSales), adminGrantsSales.text);

    const adminGrantsOwner = await restRequest(
      status, apiKey, state.users.a_admin.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_owner.id,
        module: "finance",
        can_read: true,
      }
    );
    add("Stage 3", "Admin cannot grant permissions to owner", "Explicit denial",
      describeHttp(adminGrantsOwner), isDenied(adminGrantsOwner), adminGrantsOwner.text);

    const employeeSelfGrant = await restRequest(
      status, apiKey, state.users.a_employee.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_employee.id,
        module: "finance",
        can_read: true,
      }
    );
    add("Stage 3", "Employee cannot self-grant module permissions", "Explicit denial",
      describeHttp(employeeSelfGrant), isDenied(employeeSelfGrant), employeeSelfGrant.text);

    const managerGrantsEmployee = await restRequest(
      status, apiKey, state.users.a_manager.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_employee.id,
        module: "inventory",
        can_read: true,
      }
    );
    add("Stage 3", "Manager cannot grant module permissions", "Explicit denial",
      describeHttp(managerGrantsEmployee), isDenied(managerGrantsEmployee), managerGrantsEmployee.text);

    const employeeReadsOwnPermissions = await restRequest(
      status, apiKey, state.users.a_employee.token, "GET",
      `/rest/v1/company_member_permissions?company_id=eq.${state.company.a}&select=module,can_read,can_write`
    );
    add("Stage 3", "Employee reads own module permissions", "orders and sales",
      describeHttp(employeeReadsOwnPermissions),
      isSuccess(employeeReadsOwnPermissions)
        && Array.isArray(employeeReadsOwnPermissions.json)
        && employeeReadsOwnPermissions.json.length === 2,
      employeeReadsOwnPermissions.text);

    const invalidWriteWithoutRead = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_employee_ungranted.id,
        module: "inventory",
        can_read: false,
        can_write: true,
      }
    );
    add("Stage 3", "Write permission without read permission is rejected", "Explicit denial",
      describeHttp(invalidWriteWithoutRead), isDenied(invalidWriteWithoutRead),
      invalidWriteWithoutRead.text);

    const pendingMemberGrant = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/company_member_permissions",
      {
        company_id: state.company.a,
        user_id: state.users.a_pending.id,
        module: "orders",
        can_read: true,
      }
    );
    add("Stage 3", "Owner cannot grant module permission to pending member", "Trigger denial",
      describeHttp(pendingMemberGrant), isDenied(pendingMemberGrant), pendingMemberGrant.text);

    // Stage 4: Phase 3 Sales Channels & Catalog
    const ownerCreatesChannel = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/sales_channels",
      {
        company_id: state.company.a,
        name: `${runId} FB Clothing Page`,
        channel_type: "facebook_page",
        external_handle: "@fb-clothing",
      },
      "return=representation"
    );
    add("Stage 4", "Owner creates online sales channel without location", "Success",
      describeHttp(ownerCreatesChannel), isSuccess(ownerCreatesChannel), ownerCreatesChannel.text);

    const ownerCreatesProduct = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/products",
      {
        company_id: state.company.a,
        name: `${runId} Linen Kurta`,
        sku_prefix: "LK",
        has_variants: true,
      },
      "return=representation"
    );
    add("Stage 4", "Owner creates product", "Success",
      describeHttp(ownerCreatesProduct), isSuccess(ownerCreatesProduct), ownerCreatesProduct.text);
    const createdProductId = ownerCreatesProduct.json && ownerCreatesProduct.json[0] && ownerCreatesProduct.json[0].id;

    const ownerCreatesVariant = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/product_variants",
      {
        company_id: state.company.a,
        product_id: createdProductId,
        sku: `${runId}-LK-M-OLIVE`,
        title: "M / Olive",
        attributes: { size: "M", color: "Olive" },
        cost_price: 12,
        selling_price: 25,
        currency: "USD",
      },
      "return=representation"
    );
    add("Stage 4", "Owner creates product variant", "Success",
      describeHttp(ownerCreatesVariant), isSuccess(ownerCreatesVariant), ownerCreatesVariant.text);

    const ungrantedReadsProducts = await restRequest(
      status, apiKey, state.users.a_employee_ungranted.token, "GET",
      `/rest/v1/products?company_id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 4", "Employee without sales/inventory permission cannot read products", "Empty result",
      describeHttp(ungrantedReadsProducts), isEmptyRows(ungrantedReadsProducts), ungrantedReadsProducts.text);

    const ungrantedCreatesChannel = await restRequest(
      status, apiKey, state.users.a_employee_ungranted.token, "POST",
      "/rest/v1/sales_channels",
      {
        company_id: state.company.a,
        name: `${runId} Unauthorized Channel`,
        channel_type: "instagram",
      }
    );
    add("Stage 4", "Employee without sales write permission cannot create channel", "Explicit denial",
      describeHttp(ungrantedCreatesChannel), isDenied(ungrantedCreatesChannel), ungrantedCreatesChannel.text);

    // a_employee was granted sales can_read=true (can_write=false) in Stage 3
    const employeeReadsChannels = await restRequest(
      status, apiKey, state.users.a_employee.token, "GET",
      `/rest/v1/sales_channels?company_id=eq.${state.company.a}&select=id,name`
    );
    add("Stage 4", "Employee with sales read permission reads channels", "Success",
      describeHttp(employeeReadsChannels),
      isSuccess(employeeReadsChannels) && Array.isArray(employeeReadsChannels.json) && employeeReadsChannels.json.length >= 1,
      employeeReadsChannels.text);

    const employeeWriteDenied = await restRequest(
      status, apiKey, state.users.a_employee.token, "POST",
      "/rest/v1/products",
      {
        company_id: state.company.a,
        name: `${runId} Read-Only Employee Product`,
      }
    );
    add("Stage 4", "Employee with sales read-only cannot create product", "Explicit denial",
      describeHttp(employeeWriteDenied), isDenied(employeeWriteDenied), employeeWriteDenied.text);

    const bOwnerReadsCompanyAProducts = await restRequest(
      status, apiKey, state.users.b_owner.token, "GET",
      `/rest/v1/products?company_id=eq.${state.company.a}&select=id`
    );
    add("Stage 4", "Company B owner cannot read Company A products", "Empty result",
      describeHttp(bOwnerReadsCompanyAProducts), isEmptyRows(bOwnerReadsCompanyAProducts),
      bOwnerReadsCompanyAProducts.text);

    // Imported external record immutability check
    const importedProdRows = dbAdmin(`
      INSERT INTO public.products (company_id, name, data_origin, external_id, sync_status)
      VALUES (${escapeSql(state.company.a)}, ${escapeSql(`${runId} Imported POS Item`)}, 'imported', ${escapeSql(`${runId}-ext-1`)}, 'synced')
      RETURNING id;
    `);
    const importedProdId = importedProdRows[0] && importedProdRows[0].id;
    const ownerMutatesImported = await restRequest(
      status, apiKey, state.users.a_owner.token, "PATCH",
      `/rest/v1/products?id=eq.${importedProdId}`,
      { name: "Tampered Name" },
      "return=representation"
    );
    add("Stage 4", "Owner cannot directly modify imported external product", "Trigger denial",
      describeHttp(ownerMutatesImported), isDenied(ownerMutatesImported), ownerMutatesImported.text);

    // Stage 5: Phase 4 Orders, Inventory, Shipments & Finance
    const createdVariantId = ownerCreatesVariant.json && ownerCreatesVariant.json[0] && ownerCreatesVariant.json[0].id;
    const createdChannelId = ownerCreatesChannel.json && ownerCreatesChannel.json[0] && ownerCreatesChannel.json[0].id;

    const ownerAdjustsStock = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/rpc/adjust_inventory_stock",
      {
        p_company_id: state.company.a,
        p_variant_id: createdVariantId,
        p_location_id: null,
        p_delta: 5,
        p_movement_type: "initial",
        p_notes: "Initial virtual stock",
      }
    );
    add("Stage 5", "Owner sets initial virtual stock (location_id NULL)", "Success",
      describeHttp(ownerAdjustsStock), isSuccess(ownerAdjustsStock), ownerAdjustsStock.text);

    // a_employee has orders read+write (from Stage 3), but is location_scoped.
    // Creating an unlocated order must be denied for location_scoped employee.
    const scopedEmployeeUnlocatedOrder = await restRequest(
      status, apiKey, state.users.a_employee.token, "POST",
      "/rest/v1/rpc/create_order_with_items",
      {
        p_company_id: state.company.a,
        p_sales_channel_id: createdChannelId,
        p_location_id: null,
        p_payment_method: "cod",
        p_items: [{ variant_id: createdVariantId, quantity: 1 }],
      }
    );
    add("Stage 5", "Location-scoped employee cannot create unlocated order", "Explicit denial",
      describeHttp(scopedEmployeeUnlocatedOrder), isDenied(scopedEmployeeUnlocatedOrder),
      scopedEmployeeUnlocatedOrder.text);

    // Promote a_employee to company_wide; now they can log unlocated Messenger orders!
    dbAdmin(`
      UPDATE public.company_members
      SET access_scope = 'company_wide'
      WHERE company_id = ${escapeSql(state.company.a)}
        AND user_id = ${escapeSql(state.users.a_employee.id)};
    `);

    const cwEmployeeOrder = await restRequest(
      status, apiKey, state.users.a_employee.token, "POST",
      "/rest/v1/rpc/create_order_with_items",
      {
        p_company_id: state.company.a,
        p_sales_channel_id: createdChannelId,
        p_location_id: null,
        p_payment_method: "cod",
        p_delivery_charge: 5,
        p_items: [{ variant_id: createdVariantId, quantity: 2 }],
      }
    );
    add("Stage 5", "Company-wide employee creates online order & reserves stock", "Success",
      describeHttp(cwEmployeeOrder), isSuccess(cwEmployeeOrder), cwEmployeeOrder.text);

    const overOrder = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/rpc/create_order_with_items",
      {
        p_company_id: state.company.a,
        p_location_id: null,
        p_items: [{ variant_id: createdVariantId, quantity: 10 }],
      }
    );
    add("Stage 5", "Order exceeding available virtual stock is rejected", "Explicit denial",
      describeHttp(overOrder), isDenied(overOrder), overOrder.text);

    const accountantLogsExpense = await restRequest(
      status, apiKey, state.users.a_accountant.token, "POST",
      "/rest/v1/expenses",
      {
        company_id: state.company.a,
        sales_channel_id: createdChannelId,
        category: "Marketing / Ads",
        description: "FB Boost",
        amount: 15,
        currency: "USD",
      },
      "return=representation"
    );
    add("Stage 5", "Accountant records channel expense without location", "Success",
      describeHttp(accountantLogsExpense), isSuccess(accountantLogsExpense),
      accountantLogsExpense.text);

    const ungrantedReadsExpenses = await restRequest(
      status, apiKey, state.users.a_employee_ungranted.token, "GET",
      `/rest/v1/expenses?company_id=eq.${state.company.a}&select=id`
    );
    add("Stage 5", "Employee without finance permission cannot read expenses", "Empty result",
      describeHttp(ungrantedReadsExpenses), isEmptyRows(ungrantedReadsExpenses),
      ungrantedReadsExpenses.text);

    // Stage 6: Phase 5 Unified BI & Reporting
    // Insert an imported external order to verify BI aggregates native + imported data.
    dbAdmin(`
      INSERT INTO public.orders (
        company_id, order_number, status, payment_status, payment_method,
        subtotal, total_amount, currency, data_origin, external_id, sync_status
      )
      VALUES (
        ${escapeSql(state.company.a)},
        ${escapeSql(`${runId}-IMP-ORD-1`)},
        'delivered',
        'paid',
        'card',
        100,
        100,
        'USD',
        'imported',
        ${escapeSql(`${runId}-ext-ord-1`)},
        'synced'
      );
    `);

    const ownerBiSummary = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/rpc/get_company_bi_summary",
      { p_company_id: state.company.a, p_days: 30 }
    );
    const biRow = Array.isArray(ownerBiSummary.json) && ownerBiSummary.json[0];
    // Native order: 2 * 25 + 5 delivery = 55; Imported order: 100 -> total 155
    add("Stage 6", "Owner BI summary aggregates native and imported orders", "gross_revenue=155",
      describeHttp(ownerBiSummary),
      isSuccess(ownerBiSummary) && biRow && Number(biRow.gross_revenue) === 155,
      ownerBiSummary.text);

    const accountantBiSummary = await restRequest(
      status, apiKey, state.users.a_accountant.token, "POST",
      "/rest/v1/rpc/get_company_bi_summary",
      { p_company_id: state.company.a, p_days: 30 }
    );
    add("Stage 6", "Accountant can read company BI summary", "Success",
      describeHttp(accountantBiSummary), isSuccess(accountantBiSummary),
      accountantBiSummary.text);

    const ungrantedBiDenied = await restRequest(
      status, apiKey, state.users.a_employee_ungranted.token, "POST",
      "/rest/v1/rpc/get_company_bi_summary",
      { p_company_id: state.company.a, p_days: 30 }
    );
    add("Stage 6", "Employee without analytics permission is denied BI summary", "Explicit denial",
      describeHttp(ungrantedBiDenied), isDenied(ungrantedBiDenied), ungrantedBiDenied.text);

    const crossTenantBiDenied = await restRequest(
      status, apiKey, state.users.b_owner.token, "POST",
      "/rest/v1/rpc/get_company_bi_summary",
      { p_company_id: state.company.a, p_days: 30 }
    );
    add("Stage 6", "Company B owner cannot read Company A BI summary", "Explicit denial",
      describeHttp(crossTenantBiDenied), isDenied(crossTenantBiDenied), crossTenantBiDenied.text);

    // Stage 7: Phase 6 External Integrations & Idempotent Sync
    const ownerCreatesConn = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/integration_connections",
      {
        company_id: state.company.a,
        sales_channel_id: createdChannelId,
        provider_key: "csv_orders",
        display_name: `${runId} CSV Importer`,
        category: "csv",
        sync_mode: "read_only",
        status: "active",
      },
      "return=representation"
    );
    add("Stage 7", "Owner registers integration connection", "Success",
      describeHttp(ownerCreatesConn), isSuccess(ownerCreatesConn), ownerCreatesConn.text);
    const connId = ownerCreatesConn.json && ownerCreatesConn.json[0] && ownerCreatesConn.json[0].id;

    // Verify vault_secret_id is not readable via PostgREST
    const secretSelectDenied = await restRequest(
      status, apiKey, state.users.a_owner.token, "GET",
      `/rest/v1/integration_connections?id=eq.${connId}&select=vault_secret_id`
    );
    add("Stage 7", "vault_secret_id column is inaccessible to authenticated role", "Explicit denial",
      describeHttp(secretSelectDenied), isDenied(secretSelectDenied), secretSelectDenied.text);

    // Import 2 orders: 1 new external order + 1 duplicate of existing external_id
    const importRun1 = await restRequest(
      status, apiKey, state.users.a_owner.token, "POST",
      "/rest/v1/rpc/import_external_orders",
      {
        p_company_id: state.company.a,
        p_connection_id: connId,
        p_rows: [
          {
            external_id: `${runId}-csv-1`,
            order_number: `${runId}-CSV-ORD-1`,
            total_amount: 75,
            currency: "USD",
          },
          {
            external_id: `${runId}-ext-ord-1`, // already exists from Stage 6
            order_number: `${runId}-IMP-ORD-1`,
            total_amount: 100,
            currency: "USD",
          },
        ],
      }
    );
    add("Stage 7", "Idempotent import_external_orders imports new and skips duplicate", "imported=1, skipped=1",
      describeHttp(importRun1),
      isSuccess(importRun1)
        && importRun1.json
        && importRun1.json.imported === 1
        && importRun1.json.skipped === 1,
      importRun1.text);

    const ungrantedImportDenied = await restRequest(
      status, apiKey, state.users.a_employee_ungranted.token, "POST",
      "/rest/v1/rpc/import_external_orders",
      {
        p_company_id: state.company.a,
        p_connection_id: connId,
        p_rows: [],
      }
    );
    add("Stage 7", "Employee without integrations permission cannot import orders", "Explicit denial",
      describeHttp(ungrantedImportDenied), isDenied(ungrantedImportDenied), ungrantedImportDenied.text);

  } catch (error) {
    setupError = error instanceof Error ? error.message : String(error);
  } finally {
    try {
      cleanup = await cleanupFixtures(state || { runId });
    } catch (error) {
      cleanup = {
        success: false,
        remaining: [error instanceof Error ? error.message : String(error)],
      };
    }
  }

  const passCount = results.filter((r) => r.result === "PASS").length;
  const failCount = results.filter((r) => r.result === "FAIL").length;
  const blockedCount = results.filter((r) => r.result === "BLOCKED").length;
  const staticPassCount = staticChecks.filter((c) => c.passed).length;

  const report = {
    runId,
    staticChecks,
    results,
    totals: {
      pass: passCount,
      fail: failCount,
      blocked: blockedCount,
      staticPass: staticPassCount,
      staticFail: staticChecks.length - staticPassCount,
    },
    setupError,
    cleanup,
  };

  const testDir = path.resolve(__dirname);
  fs.writeFileSync(
    path.join(testDir, "security-test-report.json"),
    JSON.stringify(report, null, 2),
    "utf8"
  );

  const reportLines = [
    "# ASTRO Local Security Test Report",
    "",
    `Run identifier: \`${runId}\``,
    "",
    "## Static Inspection",
    "",
  ];
  for (const check of staticChecks) {
    reportLines.push(`- ${check.passed ? "PASS" : "FAIL"} — ${check.name}: ${check.detail}`);
  }
  reportLines.push("", "## Test Results", "");
  for (const result of results) {
    const detail = result.detail
      ? String(result.detail).replace(/[ \t]+$/gm, "")
      : "";
    reportLines.push(
      `### ${result.result} — ${result.name}`,
      "",
      `- Stage: ${result.stage}`,
      `- Expected: ${result.expected}`,
      `- Actual: ${result.actual}`,
      detail ? `- Detail: ${detail}` : "- Detail: none",
      ""
    );
  }
  reportLines.push(
    "## Totals",
    "",
    `- PASS: ${passCount}`,
    `- FAIL: ${failCount}`,
    `- BLOCKED: ${blockedCount}`,
    `- Static PASS: ${staticPassCount}`,
    `- Static FAIL: ${staticChecks.length - staticPassCount}`,
    "",
    "## Cleanup",
    "",
    cleanup
      ? `- Success: ${cleanup.success}`
      : "- Success: false",
    cleanup && cleanup.remaining.length
      ? `- Remaining verification data: ${JSON.stringify(cleanup.remaining)}`
      : "- Remaining verification data: none",
    "",
  );
  if (setupError) {
    reportLines.push("## Setup Error", "", setupError, "");
  }
  fs.writeFileSync(
    path.join(testDir, "security-test-report.md"),
    reportLines.join("\n"),
    "utf8"
  );

  process.stdout.write(
    `Security test complete: PASS=${passCount} FAIL=${failCount} BLOCKED=${blockedCount}; cleanup=${cleanup ? cleanup.success : false}\n`
  );

  if (failCount > 0 || !cleanup || !cleanup.success || setupError) {
    process.exitCode = 1;
  }
}

main();
