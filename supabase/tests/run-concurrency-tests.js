const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const {
  dbAdmin,
  dbQuery,
  getStatus,
  makeRunId,
  restRequest,
} = require("./lib");
const { cleanupFixtures } = require("./cleanup-fixtures");
const { setupFixtures } = require("./setup-fixtures");

const dockerContainer = "supabase_db_ai_dashboard";
const results = [];

function sqlLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

class PsqlSession {
  constructor() {
    this.output = "";
    this.closed = false;
    this.process = spawn("docker", [
      "exec",
      "-i",
      dockerContainer,
      "psql",
      "-X",
      "-qAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ], { windowsHide: true });

    this.process.stdout.setEncoding("utf8");
    this.process.stderr.setEncoding("utf8");
    this.process.stdout.on("data", (chunk) => {
      this.output += chunk;
    });
    this.process.stderr.on("data", (chunk) => {
      this.output += chunk;
    });
    this.exit = new Promise((resolve, reject) => {
      this.process.once("error", reject);
      this.process.once("close", (code) => {
        this.closed = true;
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Local psql session exited ${code}: ${this.output}`));
        }
      });
    });
  }

  async execute(sql) {
    if (this.closed) {
      throw new Error("Local psql session is already closed");
    }

    const marker = `ASTRO_PSQL_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const markerLine = `${marker}\n`;
    const start = this.output.length;
    this.process.stdin.write(`${sql}\n\\echo ${marker}\n`);

    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (this.output.slice(start).includes(markerLine)) {
        return this.output
          .slice(start)
          .replace(markerLine, "")
          .trim();
      }
      if (this.closed) {
        await this.exit;
      }
      await wait(20);
    }
    throw new Error(`Timed out waiting for local psql command: ${this.output.slice(start)}`);
  }

  async backendPid() {
    const output = await this.execute("SELECT pg_backend_pid();");
    const pid = Number(output);
    if (!Number.isInteger(pid) || pid <= 0) {
      throw new Error(`Could not identify local psql backend PID: ${output}`);
    }
    return pid;
  }

  async close() {
    if (!this.closed) {
      this.process.stdin.end("\\q\n");
    }
    await this.exit;
  }
}

async function waitForBlockers(
  holderPid,
  expectedWaiters,
  timeoutMs = 10000,
  queryPattern
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const rows = dbQuery(`
      SELECT a.pid::integer AS pid,
             a.application_name,
             a.wait_event,
             a.query,
             pg_blocking_pids(a.pid) AS blockers
      FROM pg_stat_activity AS a
      WHERE a.datname = current_database()
        AND a.application_name LIKE 'PostgREST %'
        AND a.backend_type = 'client backend'
        AND a.state = 'active'
        AND a.wait_event_type = 'Lock'
        AND a.pid <> pg_backend_pid()
        AND a.query ILIKE '%' || ${sqlLiteral(queryPattern)} || '%'
        AND ${Number(holderPid)} = ANY (pg_blocking_pids(a.pid));
    `);
    if (rows.length >= expectedWaiters) {
      return rows.map((row) => ({
        pid: Number(row.pid),
        applicationName: row.application_name,
        waitEvent: row.wait_event,
        blockers: (row.blockers || []).map(Number),
        requestPattern: queryPattern,
        query: String(row.query || "").replace(/\s+/g, " ").slice(0, 180),
      }));
    }
    await wait(50);
  }
  return [];
}

function errorCode(response) {
  return response && response.json && typeof response.json === "object"
    ? response.json.code || null
    : null;
}

function expectedDenial(response, codes) {
  return (response.status === 400 || response.status === 403) &&
    codes.includes(errorCode(response));
}

function expectedLockConflict(response) {
  return response.status >= 400 && errorCode(response) === "55P03";
}

function record(name, passed, expected, actual, detail) {
  const waitEvidence = detail && detail.waitEvidence || [];
  const holderPid = detail && detail.holderPid || null;
  const lockRelationship = detail && detail.lockRelationship ||
    (holderPid
      ? `PostgREST waiter(s) ${waitEvidence.map((item) => item.pid).join(",") || "none"}; holder PID ${holderPid}`
      : "no transaction blocker expected or recorded");
  results.push({
    name,
    result: passed ? "PASS" : "FAIL",
    expected,
    actual,
    detail: detail && detail.response
      ? {
          httpStatus: detail.response.status,
          sqlstate: errorCode(detail.response),
          message: detail.response.json && detail.response.json.message || "",
          waitEvidence,
          holderPid,
          lockRelationship,
        }
      : detail || "",
    sqlstate: errorCode(detail && detail.response),
    holderPid,
    waitEvidence,
    lockRelationship,
  });
  const entry = results[results.length - 1];
  const message = detail && detail.response && detail.response.json &&
    typeof detail.response.json === "object"
    ? detail.response.json.message
    : null;
  console.log(
    `${entry.result} ${name}: ${actual}` +
    `${entry.sqlstate ? ` SQLSTATE=${entry.sqlstate}` : ""}` +
    `${message ? ` (${String(message).slice(0, 120)})` : ""}`
  );
}

async function runLockedRace({
  name,
  lockSql,
  resolutionSql,
  request,
  verify,
  queryPattern,
}) {
  const holder = new PsqlSession();
  let response;
  let waitEvidence = [];
  try {
    await holder.execute("SELECT 1;");
    await holder.execute(`BEGIN;\n${lockSql}`);
    const holderPid = await holder.backendPid();
    const pendingRequest = request();
    waitEvidence = await waitForBlockers(holderPid, 1, 10000, queryPattern);
    await holder.execute(`${resolutionSql}\nCOMMIT;`);
    response = await pendingRequest;
    const verification = verify(response);
    const blockerConfirmed = waitEvidence.length === 1 &&
      waitEvidence[0].blockers.includes(holderPid);
    const passed = blockerConfirmed && verification.passed;
    record(
      name,
      passed,
      `request-specific lock wait on holder ${holderPid}; ${verification.expected}`,
      `waiters=${JSON.stringify(waitEvidence)}; HTTP ${response.status}; ${verification.actual}`,
      { response, waitEvidence, holderPid }
    );
    return passed;
  } catch (error) {
    record(name, false, "request-specific API backend waits on the expected holder", error.message);
    return false;
  } finally {
    if (!holder.closed) {
      try {
        await holder.execute("ROLLBACK;");
      } catch {
        // The session may already have rolled back after an unexpected SQL error.
      }
      try {
        await holder.close();
      } catch (error) {
        throw error;
      }
    }
  }
}

async function runLocationReadRace({ name, state, status, apiKey }) {
  const holder = new PsqlSession();
  try {
    await holder.execute("SELECT 1;");
    await holder.execute(`
      BEGIN;
      UPDATE public.locations
      SET is_active = false
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id = ${sqlLiteral(state.location.a1)};
    `);
    const holderPid = await holder.backendPid();

    const during = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "GET",
      `/rest/v1/locations?id=eq.${state.location.a1}&select=id`
    );
    await holder.execute("COMMIT;");

    const after = await restRequest(
      status,
      apiKey,
      state.users.a_manager.token,
      "GET",
      `/rest/v1/locations?id=eq.${state.location.a1}&select=id`
    );
    const duringVisible = during.status === 200 &&
      Array.isArray(during.json) &&
      during.json.some((row) => row.id === state.location.a1);
    const afterHidden = after.status === 200 &&
      Array.isArray(after.json) &&
      after.json.length === 0;
    record(
      name,
      duringVisible && afterHidden,
      "uncommitted deactivation remains invisible; committed deactivation removes access",
      `during HTTP ${during.status} rows=${Array.isArray(during.json) ? during.json.length : "n/a"}; ` +
        `after HTTP ${after.status} rows=${Array.isArray(after.json) ? after.json.length : "n/a"}; ` +
        `read overlapped holder_pid=${holderPid}`,
      {
        holderPid,
        waitEvidence: [],
        lockRelationship: `GET completed while holder PID ${holderPid} retained its uncommitted location UPDATE; no wait expected`,
      }
    );
    return duringVisible && afterHidden;
  } catch (error) {
    record(name, false, "overlapping read observes only committed location state", error.message);
    return false;
  } finally {
    if (!holder.closed) {
      try {
        await holder.execute("ROLLBACK;");
      } catch {
        // The transaction may already have committed.
      }
      await holder.close();
    }
    dbAdmin(`
      UPDATE public.locations
      SET is_active = true
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id = ${sqlLiteral(state.location.a1)};
    `);
  }
}

async function runOwnershipRace({ state, status, apiKey }) {
  const holder = new PsqlSession();
  try {
    await holder.execute("SELECT 1;");
    await holder.execute(`
      BEGIN;
      SELECT 1 FROM public.company_members
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND user_id = ${sqlLiteral(state.users.a_owner.id)}
      FOR UPDATE;
    `);
    const holderPid = await holder.backendPid();
    const transfers = Promise.all([
      restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/rpc/transfer_company_ownership",
        {
          p_company_id: state.company.a,
          p_new_owner_user_id: state.users.a_admin.id,
        }
      ),
      restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/rpc/transfer_company_ownership",
        {
          p_company_id: state.company.a,
          p_new_owner_user_id: state.users.a_manager.id,
        }
      ),
    ]);
    const waitEvidence = await waitForBlockers(
      holderPid,
      1,
      10000,
      "transfer_company_ownership"
    );
    await holder.execute("COMMIT;");
    const [adminTransfer, managerTransfer] = await transfers;
    const owners = dbQuery(`
      SELECT count(*)::integer AS owner_count
      FROM public.company_members
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND role = 'owner'
        AND status = 'active';
    `);
    const successes = [adminTransfer, managerTransfer]
      .filter((response) => response.status >= 200 && response.status < 300).length;
    const rejected = [adminTransfer, managerTransfer].filter((response) =>
      response.status === 403 && errorCode(response) === "42501"
    ).length;
    const passed = waitEvidence.length >= 1 && successes === 1 && rejected === 1 &&
      Number(owners[0].owner_count) === 1;
    record(
      "Concurrent ownership transfers preserve one active owner",
      passed,
      `request-specific wait on holder ${holderPid}; exactly one transfer succeeds and one active owner remains`,
      `waiters=${JSON.stringify(waitEvidence)}; HTTP ${adminTransfer.status}/${managerTransfer.status}; active_owners=${owners[0].owner_count}`,
      {
        waitEvidence,
        holderPid,
        lockRelationship: `PostgREST PIDs ${waitEvidence.map((item) => item.pid).join(",")} blocked by holder PID ${holderPid}`,
      }
    );
    return passed;
  } catch (error) {
    record("Concurrent ownership transfers preserve one active owner", false,
      "overlapping ownership transfers preserve one active owner", error.message);
    return false;
  } finally {
    if (!holder.closed) {
      try {
        await holder.execute("ROLLBACK;");
      } catch {
        // The holder may already have committed.
      }
      await holder.close();
    }
  }
}

async function runHierarchyCycleRace({ state, status, apiKey }) {
  const holder = new PsqlSession();
  try {
    await holder.execute("SELECT 1;");
    await holder.execute(`
      BEGIN;
      SELECT 1 FROM public.companies
      WHERE id = ${sqlLiteral(state.company.a)}
      FOR UPDATE;
    `);
    const holderPid = await holder.backendPid();
    const first = restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a1}`,
      { parent_location_id: state.location.a2 },
      "return=representation"
    );
    const second = restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a2}`,
      { parent_location_id: state.location.a1 },
      "return=representation"
    );
    const waitEvidence = await waitForBlockers(
      holderPid,
      1,
      10000,
      "parent_location_id"
    );
    await holder.execute("COMMIT;");
    const [firstResult, secondResult] = await Promise.all([first, second]);
    const successes = [firstResult, secondResult].filter((response) =>
      response.status >= 200 && response.status < 300
    ).length;
    const rejected = [firstResult, secondResult].filter((response) =>
      expectedDenial(response, ["23514"]) || expectedLockConflict(response)
    ).length;
    const links = dbQuery(`
      SELECT
        (SELECT parent_location_id FROM public.locations
         WHERE company_id = ${sqlLiteral(state.company.a)} AND id = ${sqlLiteral(state.location.a1)}) AS a1_parent,
        (SELECT parent_location_id FROM public.locations
         WHERE company_id = ${sqlLiteral(state.company.a)} AND id = ${sqlLiteral(state.location.a2)}) AS a2_parent;
    `);
    const noCycle = !(
      links[0].a1_parent === state.location.a2 &&
      links[0].a2_parent === state.location.a1
    );
    dbAdmin(`
      UPDATE public.locations SET parent_location_id = NULL
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id IN (${sqlLiteral(state.location.a1)}, ${sqlLiteral(state.location.a2)});
    `);
    const passed = waitEvidence.length >= 1 && successes === 1 && rejected === 1 && noCycle;
    record(
      "Concurrent hierarchy changes do not create a cycle",
      passed,
      `request-specific wait on company-lock holder ${holderPid}; one succeeds, one rejects; no cycle`,
      `waiters=${JSON.stringify(waitEvidence)}; HTTP ${firstResult.status}/${secondResult.status}; ` +
        `SQLSTATE=${errorCode(firstResult) || "-"} / ${errorCode(secondResult) || "-"}; cycle=${!noCycle}`,
      {
        waitEvidence,
        holderPid,
        lockRelationship: `PostgREST PIDs ${waitEvidence.map((item) => item.pid).join(",")} blocked by company-lock holder PID ${holderPid}`,
      }
    );
    return passed;
  } catch (error) {
    record("Concurrent hierarchy changes do not create a cycle", false,
      "overlapping hierarchy updates leave an acyclic tree", error.message);
    return false;
  } finally {
    if (!holder.closed) {
      try {
        await holder.execute("ROLLBACK;");
      } catch {
        // The holder may already have committed.
      }
      await holder.close();
    }
    dbAdmin(`
      UPDATE public.locations SET parent_location_id = NULL
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id IN (${sqlLiteral(state.location.a1)}, ${sqlLiteral(state.location.a2)});
    `);
  }
}

async function runParentLocationRowLockRace({ state, status, apiKey }) {
  const holder = new PsqlSession();
  const probe = new PsqlSession();
  let response;
  let holderPid;
  let keyShareProbe = "";
  try {
    await holder.execute("SELECT 1;");
    await holder.execute(`
      BEGIN;
      UPDATE public.locations
      SET parent_location_id = parent_location_id
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id = ${sqlLiteral(state.location.a2)};
    `);
    holderPid = await holder.backendPid();

    await probe.execute("SELECT 1;");
    keyShareProbe = await probe.execute(`
      BEGIN;
      SELECT id FROM public.locations
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id = ${sqlLiteral(state.location.a2)}
      FOR KEY SHARE NOWAIT;
      COMMIT;
    `);
    const keyShareCompatible = keyShareProbe.includes(state.location.a2);

    response = await restRequest(
      status,
      apiKey,
      state.users.a_owner.token,
      "PATCH",
      `/rest/v1/locations?id=eq.${state.location.a1}`,
      { parent_location_id: state.location.a2 },
      "return=representation"
    );
    const unexpectedWaiters = await waitForBlockers(
      holderPid,
      1,
      150,
      "parent_location_id"
    );
    const stateRows = dbQuery(`
      SELECT
        (SELECT parent_location_id FROM public.locations
         WHERE company_id = ${sqlLiteral(state.company.a)}
           AND id = ${sqlLiteral(state.location.a1)}) AS child_parent,
        (SELECT parent_location_id FROM public.locations
         WHERE company_id = ${sqlLiteral(state.company.a)}
           AND id = ${sqlLiteral(state.location.a2)}) AS parent_parent;
    `);
    const retryMessage = response.json && response.json.message &&
      response.json.message.includes("retry the operation");
    const noHierarchyChange = stateRows[0] &&
      stateRows[0].child_parent === null &&
      stateRows[0].parent_parent === null;
    const passed = keyShareCompatible &&
      response.status >= 400 &&
      errorCode(response) === "55P03" &&
      retryMessage &&
      noHierarchyChange &&
      unexpectedWaiters.length === 0;
    record(
      "Parent-row NO KEY UPDATE conflicts with hierarchy FOR SHARE NOWAIT",
      passed,
      "KEY SHARE probe remains compatible; API parent change returns retryable 55P03 without waiting or changing hierarchy",
      `holder_pid=${holderPid}; key_share_probe=${keyShareCompatible}; HTTP ${response.status}; ` +
        `SQLSTATE=${errorCode(response) || "-"}; retry_message=${Boolean(retryMessage)}; ` +
        `unexpected_api_waiters=${JSON.stringify(unexpectedWaiters)}; acyclic_unchanged=${noHierarchyChange}`,
        {
          response,
          holderPid,
          waitEvidence: unexpectedWaiters,
          lockRelationship: `Holder PID ${holderPid} retains a NO KEY UPDATE row lock; KEY SHARE probe was compatible; API NOWAIT rejection is immediate`,
        }
    );
    return passed;
  } catch (error) {
    record("Parent-row NO KEY UPDATE conflicts with hierarchy FOR SHARE NOWAIT", false,
      "parent row interaction returns retryable SQLSTATE without persisting a cycle", error.message);
    return false;
  } finally {
    if (!probe.closed) {
      try {
        await probe.execute("ROLLBACK;");
      } catch {
        // The probe transaction may already have committed.
      }
      await probe.close();
    }
    if (!holder.closed) {
      try {
        await holder.execute("ROLLBACK;");
      } catch {
        // The holder transaction may already have rolled back.
      }
      await holder.close();
    }
    dbAdmin(`
      UPDATE public.locations SET parent_location_id = NULL
      WHERE company_id = ${sqlLiteral(state.company.a)}
        AND id IN (${sqlLiteral(state.location.a1)}, ${sqlLiteral(state.location.a2)});
    `);
  }
}

async function main() {
  const status = getStatus();
  const apiKey = status.ANON_KEY;
  const runId = makeRunId();
  let state;
  let cleanup;

  try {
    state = await setupFixtures(status, runId);
    const companyId = sqlLiteral(state.company.a);
    const locationId = sqlLiteral(state.location.a1);
    const projectId = sqlLiteral(state.project.aLocated);
    const managerId = sqlLiteral(state.users.a_manager.id);
    const employeeId = sqlLiteral(state.users.a_concurrent_employee.id);
    const managerToken = state.users.a_manager.token;
    const ownerToken = state.users.a_owner.token;

    await runLockedRace({
      name: "Manager assignment overlaps target suspension",
      queryPattern: "project_members",
      lockSql: `
        SELECT 1 FROM public.company_members
        WHERE company_id = ${companyId} AND user_id = ${employeeId}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.company_members SET status = 'suspended'
        WHERE company_id = ${companyId} AND user_id = ${employeeId};
      `,
      request: () => restRequest(
        status, apiKey, managerToken, "POST", "/rest/v1/project_members",
        { company_id: state.company.a, project_id: state.project.aLocated, user_id: state.users.a_concurrent_employee.id },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT count(*)::integer AS count FROM public.project_members
          WHERE company_id = ${companyId} AND project_id = ${projectId} AND user_id = ${employeeId};
        `);
        const passed = Number(rows[0].count) === 0 &&
          expectedDenial(response, ["23514", "42501"]);
        dbAdmin(`
          UPDATE public.company_members SET status = 'active'
          WHERE company_id = ${companyId} AND user_id = ${employeeId};
        `);
        return { passed, expected: "suspension denies assignment and leaves no project membership", actual: `membership_count=${rows[0].count}` };
      },
    });

    await runLockedRace({
      name: "Manager assignment overlaps target location-grant removal",
      queryPattern: "project_members",
      lockSql: `
        SELECT 1 FROM public.location_members
        WHERE company_id = ${companyId} AND location_id = ${locationId} AND user_id = ${employeeId}
        FOR UPDATE;
      `,
      resolutionSql: `
        DELETE FROM public.location_members
        WHERE company_id = ${companyId} AND location_id = ${locationId} AND user_id = ${employeeId};
      `,
      request: () => restRequest(
        status, apiKey, managerToken, "POST", "/rest/v1/project_members",
        { company_id: state.company.a, project_id: state.project.aLocated, user_id: state.users.a_concurrent_employee.id },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT count(*)::integer AS count FROM public.project_members
          WHERE company_id = ${companyId} AND project_id = ${projectId} AND user_id = ${employeeId};
        `);
        const passed = Number(rows[0].count) === 0 &&
          expectedDenial(response, ["42501"]);
        dbAdmin(`
          INSERT INTO public.location_members(company_id, location_id, user_id)
          VALUES (${companyId}, ${locationId}, ${employeeId})
          ON CONFLICT DO NOTHING;
        `);
        return { passed, expected: "grant removal denies assignment and leaves no project membership", actual: `membership_count=${rows[0].count}` };
      },
    });

    await runLockedRace({
      name: "Project update overlaps manager project-membership removal",
      queryPattern: "public\".\"projects",
      lockSql: `
        SELECT 1 FROM public.project_members
        WHERE company_id = ${companyId} AND project_id = ${projectId} AND user_id = ${managerId}
        FOR UPDATE;
      `,
      resolutionSql: `
        DELETE FROM public.project_members
        WHERE company_id = ${companyId} AND project_id = ${projectId} AND user_id = ${managerId};
      `,
      request: () => restRequest(
        status, apiKey, managerToken, "PATCH",
        `/rest/v1/projects?id=eq.${state.project.aLocated}`,
        { description: `${runId} unauthorized concurrent description` },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT description FROM public.projects
          WHERE company_id = ${companyId} AND id = ${projectId};
        `);
        const passed = response.status === 200 &&
          Array.isArray(response.json) && response.json.length === 0 &&
          rows[0] && rows[0].description === "Isolated security test project";
        dbAdmin(`
          INSERT INTO public.project_members(company_id, project_id, user_id)
          VALUES (${companyId}, ${projectId}, ${managerId})
          ON CONFLICT DO NOTHING;
        `);
        return { passed, expected: "membership removal denies update and preserves description", actual: `description_unchanged=${passed}` };
      },
    });

    await runLockedRace({
      name: "Project write overlaps manager-to-employee role change",
      queryPattern: "public\".\"projects",
      lockSql: `
        SELECT 1 FROM public.company_members
        WHERE company_id = ${companyId} AND user_id = ${managerId}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.company_members SET role = 'employee'
        WHERE company_id = ${companyId} AND user_id = ${managerId};
      `,
      request: () => restRequest(
        status,
        apiKey,
        managerToken,
        "PATCH",
        `/rest/v1/projects?id=eq.${state.project.aLocated}`,
        { description: `${runId} unauthorized after project-role change` },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT cm.role, p.description
          FROM public.company_members cm
          JOIN public.projects p
            ON p.company_id = cm.company_id
           AND p.id = ${projectId}
          WHERE cm.company_id = ${companyId} AND cm.user_id = ${managerId};
        `);
        const passed = response.status === 200 &&
          Array.isArray(response.json) && response.json.length === 0 &&
          rows[0] && rows[0].role === "employee" &&
          rows[0].description === "Isolated security test project";
        try {
          return {
            passed,
            expected: "role change denies project write and preserves project description",
            actual: `role=${rows[0] && rows[0].role}; description_unchanged=${Boolean(rows[0] && rows[0].description === "Isolated security test project")}`,
          };
        } finally {
          dbAdmin(`
            UPDATE public.company_members SET role = 'manager'
            WHERE company_id = ${companyId} AND user_id = ${managerId};
          `);
        }
      },
    });

    await runLockedRace({
      name: "Project DELETE overlaps manager-to-employee role change",
      queryPattern: 'public"."projects',
      lockSql: `
        SELECT 1 FROM public.company_members
        WHERE company_id = ${companyId} AND user_id = ${managerId}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.company_members SET role = 'employee'
        WHERE company_id = ${companyId} AND user_id = ${managerId};
      `,
      request: () => restRequest(
        status,
        apiKey,
        managerToken,
        "DELETE",
        `/rest/v1/projects?id=eq.${state.project.aLocated}`,
        undefined,
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT cm.role, p.id, p.name
          FROM public.company_members cm
          JOIN public.projects p
            ON p.company_id = cm.company_id
           AND p.id = ${projectId}
          WHERE cm.company_id = ${companyId} AND cm.user_id = ${managerId};
        `);
        const returnedNoRows = response.status === 204 ||
          (response.status === 200 &&
           Array.isArray(response.json) &&
           response.json.length === 0);
        const passed = returnedNoRows &&
          rows[0] &&
          rows[0].role === "employee" &&
          rows[0].id === state.project.aLocated &&
          rows[0].name === `${runId} Located Project`;
        try {
          return {
            passed,
            expected: "role change denies project DELETE and leaves the project intact",
            actual: `role=${rows[0] && rows[0].role}; project_count=${rows.length}; ` +
              `HTTP ${response.status}; intact=${Boolean(rows[0] && rows[0].id === state.project.aLocated)}`,
          };
        } finally {
          dbAdmin(`
            UPDATE public.company_members SET role = 'manager'
            WHERE company_id = ${companyId} AND user_id = ${managerId};
          `);
        }
      },
    });

    await runLockedRace({
      name: "Location write overlaps manager-to-employee role change",
      queryPattern: "public\".\"locations",
      lockSql: `
        SELECT 1 FROM public.company_members
        WHERE company_id = ${companyId} AND user_id = ${managerId}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.company_members SET role = 'employee'
        WHERE company_id = ${companyId} AND user_id = ${managerId};
      `,
      request: () => restRequest(
        status,
        apiKey,
        managerToken,
        "PATCH",
        `/rest/v1/locations?id=eq.${state.location.a1}`,
        { name: `${runId} unauthorized location role update` },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT cm.role, l.name
          FROM public.company_members cm
          JOIN public.locations l
            ON l.company_id = cm.company_id
           AND l.id = ${locationId}
          WHERE cm.company_id = ${companyId} AND cm.user_id = ${managerId};
        `);
        const passed = response.status === 200 &&
          Array.isArray(response.json) && response.json.length === 0 &&
          rows[0] && rows[0].role === "employee" &&
          rows[0].name === `${runId} Location A1`;
        try {
          return {
            passed,
            expected: "role change denies location write and preserves location name",
            actual: `role=${rows[0] && rows[0].role}; name_unchanged=${Boolean(rows[0] && rows[0].name === `${runId} Location A1`)}`,
          };
        } finally {
          dbAdmin(`
            UPDATE public.company_members SET role = 'manager'
            WHERE company_id = ${companyId} AND user_id = ${managerId};
          `);
        }
      },
    });

    await runLockedRace({
      name: "Project update overlaps location deactivation",
      queryPattern: "public\".\"projects",
      lockSql: `
        SELECT 1 FROM public.locations
        WHERE company_id = ${companyId} AND id = ${locationId}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.locations SET is_active = false
        WHERE company_id = ${companyId} AND id = ${locationId};
      `,
      request: () => restRequest(
        status, apiKey, managerToken, "PATCH",
        `/rest/v1/projects?id=eq.${state.project.aLocated}`,
        { description: `${runId} deactivated-location update` },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT description FROM public.projects
          WHERE company_id = ${companyId} AND id = ${projectId};
        `);
        const passed = response.status === 200 &&
          Array.isArray(response.json) && response.json.length === 0 &&
          rows[0] && rows[0].description === "Isolated security test project";
        dbAdmin(`
          UPDATE public.locations SET is_active = true
          WHERE company_id = ${companyId} AND id = ${locationId};
        `);
        return { passed, expected: "deactivation denies project update and preserves description", actual: `description_unchanged=${passed}` };
      },
    });

    await runLockedRace({
      name: "Project creation overlaps manager location-grant removal",
      queryPattern: "create_project_with_membership",
      lockSql: `
        SELECT 1 FROM public.location_members
        WHERE company_id = ${companyId} AND location_id = ${locationId} AND user_id = ${managerId}
        FOR UPDATE;
      `,
      resolutionSql: `
        DELETE FROM public.location_members
        WHERE company_id = ${companyId} AND location_id = ${locationId} AND user_id = ${managerId};
      `,
      request: () => restRequest(
        status, apiKey, managerToken, "POST",
        "/rest/v1/rpc/create_project_with_membership",
        {
          p_company_id: state.company.a,
          p_name: `${runId} concurrent create must fail`,
          p_status: "active",
          p_priority: "normal",
          p_description: "Concurrent grant-removal test",
          p_location_id: state.location.a1,
          p_progress: 0,
        }
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT count(*)::integer AS count FROM public.projects
          WHERE company_id = ${companyId} AND name = ${sqlLiteral(`${runId} concurrent create must fail`)};
        `);
        const passed = Number(rows[0].count) === 0 &&
          expectedDenial(response, ["42501"]);
        dbAdmin(`
          INSERT INTO public.location_members(company_id, location_id, user_id)
          VALUES (${companyId}, ${locationId}, ${managerId})
          ON CONFLICT DO NOTHING;
        `);
        return { passed, expected: "grant removal rejects project creation with no project persisted", actual: `HTTP ${response.status}; project_count=${rows[0].count}` };
      },
    });

    await runLockedRace({
      name: "Project-member removal overlaps employee suspension",
      queryPattern: "project_members",
      lockSql: `
        SELECT 1 FROM public.company_members
        WHERE company_id = ${companyId} AND user_id = ${sqlLiteral(state.users.a_employee.id)}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.company_members SET status = 'suspended'
        WHERE company_id = ${companyId} AND user_id = ${sqlLiteral(state.users.a_employee.id)};
      `,
      request: () => restRequest(
        status, apiKey, ownerToken, "DELETE",
        `/rest/v1/project_members?company_id=eq.${state.company.a}&project_id=eq.${state.project.aLocated}&user_id=eq.${state.users.a_employee.id}`
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT cm.status,
            (SELECT count(*)::integer FROM public.project_members pm
             WHERE pm.company_id = cm.company_id AND pm.user_id = cm.user_id) AS project_memberships
          FROM public.company_members cm
          WHERE cm.company_id = ${companyId} AND cm.user_id = ${sqlLiteral(state.users.a_employee.id)};
        `);
        const passed = response.status === 204 &&
          rows[0] && rows[0].status === "suspended" &&
          Number(rows[0].project_memberships) === 0;
        dbAdmin(`
          UPDATE public.company_members SET status = 'active'
          WHERE company_id = ${companyId} AND user_id = ${sqlLiteral(state.users.a_employee.id)};
        `);
        return { passed, expected: "suspension cleanup and explicit removal leave no project membership", actual: `status=${rows[0].status}; memberships=${rows[0].project_memberships}; HTTP ${response.status}` };
      },
    });

    await runLockedRace({
      name: "Owner/admin location write overlaps actor suspension",
      queryPattern: "public\".\"locations",
      lockSql: `
        SELECT 1 FROM public.company_members
        WHERE company_id = ${companyId} AND user_id = ${sqlLiteral(state.users.a_admin.id)}
        FOR UPDATE;
      `,
      resolutionSql: `
        UPDATE public.company_members SET status = 'suspended'
        WHERE company_id = ${companyId} AND user_id = ${sqlLiteral(state.users.a_admin.id)};
      `,
      request: () => restRequest(
        status,
        apiKey,
        state.users.a_admin.token,
        "POST",
        "/rest/v1/locations",
        {
          company_id: state.company.a,
          name: `${runId} suspended admin location`,
          location_type: "other",
        },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT count(*)::integer AS count FROM public.locations
          WHERE company_id = ${companyId}
            AND name = ${sqlLiteral(`${runId} suspended admin location`)};
        `);
        const passed = expectedDenial(response, ["42501"]) &&
          Number(rows[0].count) === 0;
        dbAdmin(`
          UPDATE public.company_members SET status = 'active'
          WHERE company_id = ${companyId}
            AND user_id = ${sqlLiteral(state.users.a_admin.id)};
        `);
        return {
          passed,
          expected: "suspension denies owner/admin write and no location is persisted",
          actual: `location_count=${rows[0].count}`,
        };
      },
    });

    await runLocationReadRace({
      name: "Location access overlaps location deactivation",
      state,
      status,
      apiKey,
    });

    await runParentLocationRowLockRace({ state, status, apiKey });
    await runHierarchyCycleRace({ state, status, apiKey });

    await runLockedRace({
      name: "Project update overlaps location deletion and FK scope change",
      queryPattern: "public\".\"projects",
      lockSql: `
        DELETE FROM public.locations
        WHERE company_id = ${companyId} AND id = ${locationId};
      `,
      resolutionSql: "",
      request: () => restRequest(
        status,
        apiKey,
        managerToken,
        "PATCH",
        `/rest/v1/projects?id=eq.${state.project.aLocated}`,
        { description: `${runId} update during location deletion` },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT description, location_id FROM public.projects
          WHERE company_id = ${companyId} AND id = ${projectId};
        `);
        const passed = response.status === 200 &&
          Array.isArray(response.json) && response.json.length === 0 &&
          rows[0] &&
          rows[0].description === "Isolated security test project" &&
          rows[0].location_id === null;
        return {
          passed,
          expected: "location deletion nulls project scope; manager update is denied without deadlock",
          actual: `description_unchanged=${rows[0] && rows[0].description === "Isolated security test project"}; location_id=${rows[0] && rows[0].location_id}`,
        };
      },
    });

    await runOwnershipRace({ state, status, apiKey });

    await runLockedRace({
      name: "Module permission grant overlaps target member suspension",
      queryPattern: "company_member_permissions",
      lockSql: `
        UPDATE public.company_members
        SET status = 'suspended'
        WHERE company_id = ${companyId}
          AND user_id = ${employeeId};
      `,
      resolutionSql: "",
      request: () => restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/company_member_permissions",
        {
          company_id: state.company.a,
          user_id: state.users.a_concurrent_employee.id,
          module: "orders",
          can_read: true,
        },
        "return=representation"
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT count(*) AS count
          FROM public.company_member_permissions
          WHERE company_id = ${companyId}
            AND user_id = ${employeeId};
        `);
        dbAdmin(`
          UPDATE public.company_members SET status = 'active'
          WHERE company_id = ${companyId} AND user_id = ${employeeId};
        `);
        const permissionCount = Number((rows[0] && rows[0].count) || 0);
        const passed = response.status === 400 &&
          response.json &&
          response.json.code === "23514" &&
          permissionCount === 0;
        return {
          passed,
          expected: "suspension denies module permission grant and leaves no permission row",
          actual: `HTTP ${response.status}; permission_count=${permissionCount}`,
          sqlstate: response.json && response.json.code,
        };
      },
    });

    // Concurrency test for Phase 4: Concurrent order stock reservation
    const stockSetupRows = dbAdmin(`
      WITH prod AS (
        INSERT INTO public.products (company_id, name)
        VALUES (${companyId}, ${sqlLiteral(`${runId} Concurrent Tee`)})
        RETURNING id
      ),
      var AS (
        INSERT INTO public.product_variants (company_id, product_id, sku, title, selling_price)
        SELECT ${companyId}, prod.id, ${sqlLiteral(`${runId}-CONC-TEE`)}, 'L / Black', 20
        FROM prod
        RETURNING id
      )
      INSERT INTO public.inventory_balances (company_id, variant_id, location_id, on_hand, reserved)
      SELECT ${companyId}, var.id, NULL, 1, 0
      FROM var
      RETURNING variant_id;
    `);
    const concVariantId = stockSetupRows[0] && stockSetupRows[0].variant_id;

    await runLockedRace({
      name: "Order creation overlaps competing stock reservation on last unit",
      queryPattern: "create_order_with_items",
      lockSql: `
        UPDATE public.inventory_balances
        SET reserved = reserved + 1
        WHERE company_id = ${companyId}
          AND variant_id = ${sqlLiteral(concVariantId)}
          AND location_id IS NULL;
      `,
      resolutionSql: "",
      request: () => restRequest(
        status,
        apiKey,
        state.users.a_owner.token,
        "POST",
        "/rest/v1/rpc/create_order_with_items",
        {
          p_company_id: state.company.a,
          p_location_id: null,
          p_items: [{ variant_id: concVariantId, quantity: 1 }],
        }
      ),
      verify: (response) => {
        const rows = dbQuery(`
          SELECT on_hand, reserved
          FROM public.inventory_balances
          WHERE company_id = ${companyId}
            AND variant_id = ${sqlLiteral(concVariantId)}
            AND location_id IS NULL;
        `);
        const bal = rows[0] || {};
        const passed = response.status === 400 &&
          response.json &&
          response.json.code === "23514" &&
          Number(bal.on_hand) === 1 &&
          Number(bal.reserved) === 1;
        return {
          passed,
          expected: "competing reservation denies second order with 23514 and prevents oversell",
          actual: `HTTP ${response.status}; on_hand=${bal.on_hand}; reserved=${bal.reserved}`,
          sqlstate: response.json && response.json.code,
        };
      },
    });
  } catch (error) {
    console.error(`Concurrency suite setup/execution error: ${error.message}`);
    results.push({
      name: "Concurrency suite execution",
      result: "FAIL",
      expected: "all scenarios execute without unexpected database errors",
      actual: error.message,
      detail: "",
      sqlstate: null,
    });
  } finally {
    if (state) {
      cleanup = await cleanupFixtures(state);
      console.log(`Fixture cleanup: ${cleanup.success ? "PASS" : "FAIL"}`);
    }
  }

  const counts = results.reduce((summary, item) => {
    summary[item.result] += 1;
    return summary;
  }, { PASS: 0, FAIL: 0 });
  const report = {
    runId,
    generatedAt: new Date().toISOString(),
    counts,
    cleanup: cleanup || { success: false },
    tests: results,
  };
  fs.writeFileSync(
    path.join(__dirname, "concurrency-test-report.json"),
    `${JSON.stringify(report, null, 2)}\n`
  );
  const markdown = [
    "# ASTRO local Supabase concurrency test report",
    "",
    `- Run: \`${runId}\``,
    `- Generated: ${report.generatedAt}`,
    `- Results: ${counts.PASS} PASS, ${counts.FAIL} FAIL`,
    `- Cleanup: ${report.cleanup.success ? "PASS" : "FAIL"}`,
    "",
    "| Test | Result | Expected | Actual | SQLSTATE | Wait/blocker evidence |",
    "| --- | --- | --- | --- | --- | --- |",
    ...results.map((item) => {
      const state = item.sqlstate || "";
      const evidence = String(item.lockRelationship || "")
        .replace(/\|/g, "\\|");
      return `| ${item.name} | ${item.result} | ${item.expected} | ${item.actual} | ${state} | ${evidence} |`;
    }),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(__dirname, "concurrency-test-report.md"), markdown);
  console.log(`Concurrency suite complete: PASS=${counts.PASS} FAIL=${counts.FAIL}; cleanup=${Boolean(cleanup && cleanup.success)}`);
  if (counts.FAIL || !cleanup || !cleanup.success) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Concurrency suite failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { PsqlSession, errorCode, results, runLockedRace, sqlLiteral, waitForBlockers };
