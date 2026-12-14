const {
  createAuthUser,
  dbAdmin,
  makePassword,
  restRequest,
} = require("./lib");
const { cleanupFixtures } = require("./cleanup-fixtures");

async function setupFixtures(status, runId) {
  try {
    return await createFixtures(status, runId);
  } catch (error) {
    const cleanup = await cleanupFixtures({ runId });
    if (!cleanup.success) {
      throw new Error(`Fixture setup failed and cleanup was incomplete: ${error.message}`);
    }
    throw error;
  }
}

async function createFixtures(status, runId) {
  const apiKey = status.ANON_KEY;
  const state = { runId, users: {}, company: {}, location: {}, project: {} };
  const names = [
    "a_owner",
    "a_admin",
    "a_manager",
    "a_manager2",
    "a_accountant",
    "a_employee",
    "a_employee_ungranted",
    "a_concurrent_employee",
    "a_pending",
    "a_suspended",
    "b_owner",
    "b_member",
  ];

  for (const name of names) {
    const email = `${runId}_${name}@local.test`;
    const password = makePassword();
    state.users[name] = await createAuthUser(status, apiKey, email, password);
  }

  async function rpc(user, functionName, args) {
    const result = await restRequest(
      status,
      apiKey,
      user.token,
      "POST",
      `/rest/v1/rpc/${functionName}`,
      args
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`${functionName} setup failed (${result.status})`);
    }
    return typeof result.json === "string" ? result.json : result.json;
  }

  state.company.a = await rpc(
    state.users.a_owner,
    "create_company_with_owner",
    {
      p_name: `${runId} Company A`,
      p_slug: `${runId.replace(/_/g, "-")}-a`,
      p_industry: "Testing",
      p_country: "US",
    }
  );
  state.company.b = await rpc(
    state.users.b_owner,
    "create_company_with_owner",
    {
      p_name: `${runId} Company B`,
      p_slug: `${runId.replace(/_/g, "-")}-b`,
      p_industry: "Testing",
      p_country: "US",
    }
  );

  const uuid = (value) => `'${value}'`;
  const userIds = Object.fromEntries(
    Object.entries(state.users).map(([name, user]) => [name, uuid(user.id)])
  );

  dbAdmin(`
    INSERT INTO public.company_members
      (company_id, user_id, role, status)
    VALUES
      (${uuid(state.company.a)}, ${userIds.a_owner}, 'owner', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_admin}, 'admin', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_manager}, 'manager', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_manager2}, 'manager', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_accountant}, 'accountant', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_employee}, 'employee', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_employee_ungranted}, 'employee', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_concurrent_employee}, 'employee', 'active'),
      (${uuid(state.company.a)}, ${userIds.a_pending}, 'employee', 'pending'),
      (${uuid(state.company.a)}, ${userIds.a_suspended}, 'employee', 'suspended'),
      (${uuid(state.company.b)}, ${userIds.b_member}, 'employee', 'active')
    ON CONFLICT (company_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, status = EXCLUDED.status;
  `);

  async function createLocation(user, companyId, name, locationType) {
    const result = await restRequest(
      status,
      apiKey,
      user.token,
      "POST",
      "/rest/v1/locations",
      {
        company_id: companyId,
        name,
        location_type: locationType,
        address: "1 Test Avenue",
        city: "Test City",
        country: "US",
      },
      "return=representation"
    );
    if (result.status < 200 || result.status >= 300 || !Array.isArray(result.json) || !result.json[0]) {
      throw new Error(`Location setup failed (${result.status})`);
    }
    return result.json[0].id;
  }

  state.location.a1 = await createLocation(
    state.users.a_owner,
    state.company.a,
    `${runId} Location A1`,
    "retail_store"
  );
  state.location.a2 = await createLocation(
    state.users.a_owner,
    state.company.a,
    `${runId} Location A2`,
    "warehouse"
  );
  state.location.b1 = await createLocation(
    state.users.b_owner,
    state.company.b,
    `${runId} Location B1`,
    "regional_office"
  );

  dbAdmin(`
    INSERT INTO public.location_members (company_id, location_id, user_id)
    VALUES
      (${uuid(state.company.a)}, ${uuid(state.location.a1)}, ${userIds.a_manager}),
      (${uuid(state.company.a)}, ${uuid(state.location.a1)}, ${userIds.a_employee}),
      (${uuid(state.company.a)}, ${uuid(state.location.a1)}, ${userIds.a_concurrent_employee}),
      (${uuid(state.company.b)}, ${uuid(state.location.b1)}, ${userIds.b_member})
    ON CONFLICT DO NOTHING;
  `);

  async function createProject(user, companyId, locationId, name) {
    return rpcProject(user, companyId, locationId, name);
  }

  async function rpcProject(user, companyId, locationId, name) {
    const result = await restRequest(
      status,
      apiKey,
      user.token,
      "POST",
      "/rest/v1/rpc/create_project_with_membership",
      {
        p_company_id: companyId,
        p_name: name,
        p_status: "active",
        p_priority: "normal",
        p_description: "Isolated security test project",
        p_location_id: locationId,
        p_progress: 0,
      }
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`Project setup failed (${result.status})`);
    }
    return typeof result.json === "string" ? result.json : result.json;
  }

  state.project.aLocated = await createProject(
    state.users.a_owner,
    state.company.a,
    state.location.a1,
    `${runId} Located Project`
  );
  state.project.aUnlocated = await createProject(
    state.users.a_owner,
    state.company.a,
    null,
    `${runId} Unlocated Project`
  );
  state.project.bLocated = await createProject(
    state.users.b_owner,
    state.company.b,
    state.location.b1,
    `${runId} Company B Project`
  );

  for (const [userName, projectId] of [
    ["a_manager", state.project.aLocated],
    ["a_employee", state.project.aLocated],
    ["a_employee", state.project.aUnlocated],
  ]) {
    const result = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "POST",
      "/rest/v1/project_members",
      {
        company_id: state.company.a,
        project_id: projectId,
        user_id: state.users[userName].id,
      },
      "return=representation"
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`Project membership setup failed (${result.status})`);
    }
  }

  const bMemberResult = await restRequest(
    status,
    apiKey,
    state.users.b_owner.token,
    "POST",
    "/rest/v1/project_members",
    {
      company_id: state.company.b,
      project_id: state.project.bLocated,
      user_id: state.users.b_member.id,
    },
    "return=representation"
  );
  if (bMemberResult.status < 200 || bMemberResult.status >= 300) {
    throw new Error(`Company B project membership setup failed (${bMemberResult.status})`);
  }

  return state;
}

module.exports = { setupFixtures };
