// Projects, tasks, calendar events and the dashboard summary: who can see and
// change what, plus lock contention. Checks go through real Auth users and
// PostgREST; administrative SQL is used only for setup and to verify results.
const fs = require("node:fs");
const path = require("node:path");
const { dbQuery, dbScript, getStatus, makeRunId, restRequest } = require("./lib");
const { setupFixtures } = require("./setup-fixtures");
const { cleanupFixtures } = require("./cleanup-fixtures");
const { errorCode, results: raceResults, runLockedRace, sqlLiteral: q } = require("./run-concurrency-tests");

const results = [];
const ok = (r) => r.status >= 200 && r.status < 300;
const rows = (r) => (ok(r) && Array.isArray(r.json) ? r.json.length : -1);

function check(area, name, passed, actual) {
  const detail = actual && typeof actual === "object" && "status" in actual
    ? `HTTP ${actual.status} ${errorCode(actual) || ""} ${String(actual.text || "").slice(0, 160)}`.trim()
    : String(actual);
  results.push({ area, name, result: passed ? "PASS" : "FAIL", actual: detail });
  if (!passed) console.log(`FAIL [${area}] ${name}: ${detail}`);
}

async function run(status, state, runId) {
  const { users } = state;
  const A = state.company.a;
  const B = state.company.b;
  const { a1, a2, b1 } = state.location;
  const { aLocated, aUnlocated, bLocated } = state.project;
  const call = (user, method, route, body, prefer = "return=representation") =>
    restRequest(status, status.ANON_KEY, user ? user.token : null, method, `/rest/v1/${route}`, body, prefer);
  const get = (user, route) => call(user, "GET", route);
  const create = (user, table, body) => call(user, "POST", table, body);
  const patch = (user, table, id, body) => call(user, "PATCH", `${table}?id=eq.${id}`, body);
  const remove = (user, table, id) => call(user, "DELETE", `${table}?id=eq.${id}`);
  const rpc = (user, name, body) => call(user, "POST", `rpc/${name}`, body);
  const refused = (r, code = "42501") => !ok(r) && errorCode(r) === code;
  const untouched = (r) => rows(r) === 0; // RLS hid the row, so nothing changed
  const stored = (table, id, column) =>
    dbQuery(`SELECT ${column} AS v FROM public.${table} WHERE id = ${q(id)};`)[0]?.v;
  const make = async (user, table, body) => {
    const r = await create(user, table, body);
    if (!ok(r)) throw new Error(`Setup insert into ${table} failed: ${r.text}`);
    return r.json[0];
  };

  const owner = users.a_owner;
  const admin = users.a_admin;
  const manager = users.a_manager; // location A1, member of the located project
  const wide = users.a_manager2; // company-wide manager
  const accountant = users.a_accountant;
  const worker = users.a_employee; // both projects, location A1, Projects write
  const plain = users.a_employee_ungranted; // no permission, no project, no location
  const outsider = users.b_owner;

  dbScript(`
    UPDATE public.company_members SET access_scope = 'company_wide'
    WHERE company_id = ${q(A)} AND user_id = ${q(wide.id)};
    INSERT INTO public.company_member_permissions (company_id, user_id, module, can_read, can_write)
    VALUES (${q(A)}, ${q(worker.id)}, 'projects', true, true);
  `);

  const task = (extra) => ({ company_id: A, title: `${runId} task`, ...extra });
  const start = "2027-01-10T09:00:00Z";
  const end = "2027-01-10T10:00:00Z";
  const event = (extra) => ({
    company_id: A, title: `${runId} event`, event_type: "meeting", starts_at: start, ends_at: end, ...extra,
  });

  // ---- Projects ------------------------------------------------------------
  const projectId = (await rpc(owner, "create_project_with_membership", {
    p_company_id: A, p_name: `${runId} P`, p_status: "planning", p_priority: "high",
    p_budget_amount: 100, p_budget_currency: "USD", p_due_date: "2027-02-01",
  })).json;
  check("Projects", "Owner creates a project through the RPC", typeof projectId === "string", projectId);
  let r = await patch(owner, "projects", projectId, { status: "completed", progress: 100 });
  check("Projects", "Owner edits a project", rows(r) === 1 && r.json[0].progress === 100, r);
  check("Projects", "Non-member manager cannot edit it", untouched(await patch(manager, "projects", projectId, { name: "x" })), "hidden");
  check("Projects", "Employee cannot edit a project", untouched(await patch(worker, "projects", aLocated, { name: "x" })), "hidden");
  check("Projects", "Employee cannot create a project", refused(await rpc(worker, "create_project_with_membership", {
    p_company_id: A, p_name: "x", p_status: "planning", p_priority: "low" })), "42501");
  check("Projects", "Other company cannot read it", rows(await get(outsider, `projects?id=eq.${projectId}`)) === 0, "0 rows");
  const inDoomed = await make(owner, "tasks", task({ project_id: projectId, assignee_id: owner.id }));
  const eventInDoomed = await make(owner, "calendar_events", event({ project_id: projectId }));
  check("Projects", "Owner deletes a project", rows(await remove(owner, "projects", projectId)) === 1, "deleted");
  check("Projects", "Its tasks and events are deleted with it",
    stored("tasks", inDoomed.id, "id") === undefined && stored("calendar_events", eventInDoomed.id, "id") === undefined, "gone");

  // ---- Tasks: create and read ----------------------------------------------
  const general = await make(owner, "tasks", task());
  check("Tasks", "Task needs neither project nor location", general.project_id === null && general.location_id === null, "company-wide");
  check("Tasks", "Creator is recorded by the database", general.created_by === owner.id, general.created_by);
  r = await create(owner, "tasks", task({ created_by: admin.id }));
  check("Tasks", "Creator cannot be forged", refused(r), r);
  r = await create(owner, "tasks", task({ completed_at: start }));
  check("Tasks", "Completion time cannot be forged", refused(r), r);
  const located = await make(manager, "tasks", task({ project_id: aLocated, assignee_id: worker.id }));
  check("Tasks", "Manager creates a task in own project", Boolean(located.id), located.id);
  const atA1 = await make(manager, "tasks", task({ location_id: a1 }));
  check("Tasks", "Manager creates a task at own location", atA1.location_id === a1, atA1.location_id);
  const byWorker = await make(worker, "tasks", task({ project_id: aUnlocated }));
  check("Tasks", "Employee with Projects write creates in own project", Boolean(byWorker.id), byWorker.id);
  const wideTask = await make(wide, "tasks", task());
  check("Tasks", "Company-wide manager creates a company task", Boolean(wideTask.id), wideTask.id);

  for (const [name, user, body] of [
    ["Manager in a project they do not belong to", manager, { project_id: aUnlocated }],
    ["Manager at another location", manager, { location_id: a2 }],
    ["Location-scoped manager company-wide", manager, {}],
    ["Employee without permission", plain, {}],
    ["Accountant", accountant, {}],
    ["Suspended member", users.a_suspended, {}],
    ["Pending member", users.a_pending, {}],
    ["Owner of another company", outsider, {}],
  ]) {
    r = await create(user, "tasks", task(body));
    check("Tasks", `Create refused: ${name}`, refused(r), r);
  }
  r = await create(null, "tasks", task());
  check("Tasks", "Create refused: signed out", !ok(r), r);

  const sees = async (user, id) => rows(await get(user, `tasks?id=eq.${id}`)) === 1;
  for (const [name, user, id, expected] of [
    ["Admin sees every task", admin, located.id, true],
    ["Accountant sees every task", accountant, located.id, true],
    ["Project member sees project tasks", worker, located.id, true],
    ["Manager outside the project does not", manager, byWorker.id, false],
    ["Company-wide manager outside the project does not", wide, located.id, false],
    ["Company-wide manager sees location tasks", wide, atA1.id, true],
    ["Employee without permission does not see company tasks", plain, general.id, false],
    ["Location-scoped manager does not see company tasks", manager, general.id, false],
    ["Suspended member sees nothing", users.a_suspended, general.id, false],
    ["Another company sees nothing", outsider, general.id, false],
  ]) {
    const actual = await sees(user, id);
    check("Tasks", name, actual === expected, `visible=${actual}`);
  }
  check("Tasks", "Signed-out visitors see nothing", rows(await get(null, "tasks?select=id")) <= 0, "none");

  // ---- Tasks: assignee rules -------------------------------------------------
  for (const [name, body, code] of [
    ["someone from another company", { assignee_id: outsider.id }, "23514"],
    ["a suspended member", { assignee_id: users.a_suspended.id }, "23514"],
    ["a pending member", { assignee_id: users.a_pending.id }, "23514"],
    ["an employee outside the project", { project_id: aLocated, assignee_id: plain.id }, "23514"],
    ["an employee without the location", { location_id: a1, assignee_id: plain.id }, "23514"],
    ["another company's project", { project_id: bLocated }, "23503"],
    ["another company's location", { location_id: b1 }, "23514"],
    ["a project and a location together", { project_id: aLocated, location_id: a1 }, "23514"],
    ["an unknown status", { status: "maybe" }, "23514"],
    ["an unknown priority", { priority: "maybe" }, "23514"],
    ["an empty title", { title: "  " }, "23514"],
  ]) {
    r = await create(owner, "tasks", task(body));
    check("Tasks", `Refused: ${name}`, refused(r, code), r);
  }
  // The same answer for a member and a stranger, so nothing leaks.
  const probeMember = await create(outsider, "tasks", task({ assignee_id: worker.id }));
  const probeStranger = await create(outsider, "tasks", task({ assignee_id: outsider.id }));
  check("Tasks", "Errors do not reveal who works at another company",
    refused(probeMember) && probeMember.text === probeStranger.text, probeMember);
  const mine = await make(owner, "tasks", task({ assignee_id: plain.id, priority: "high" }));
  check("Tasks", "A company task can go to any active member", mine.assignee_id === plain.id, mine.assignee_id);

  // ---- Tasks: assignee can change only the status ----------------------------
  check("Tasks", "Assignee sees the task", await sees(plain, mine.id), "visible");
  r = await patch(plain, "tasks", mine.id, { status: "done" });
  check("Tasks", "Assignee completes it and the time is recorded", rows(r) === 1 && Boolean(r.json[0].completed_at), r);
  r = await patch(plain, "tasks", mine.id, { status: "in_progress" });
  check("Tasks", "Reopening clears the completion time", rows(r) === 1 && r.json[0].completed_at === null, r);
  for (const [name, body] of [
    ["title", { title: "x" }], ["priority", { priority: "low" }], ["due date", { due_date: "2027-01-01" }],
    ["description", { description: "x" }], ["assignee", { assignee_id: owner.id }],
    ["location", { location_id: a1 }], ["project", { project_id: aUnlocated }],
  ]) {
    r = await patch(plain, "tasks", mine.id, body);
    check("Tasks", `Assignee cannot change the ${name}`, refused(r), r);
  }
  check("Tasks", "Assignee cannot delete it", untouched(await remove(plain, "tasks", mine.id)) && Boolean(stored("tasks", mine.id, "id")), "kept");
  r = await create(owner, "tasks", task({ assignee_id: accountant.id }));
  check("Tasks", "Accountant updates the status of an own task", rows(await patch(accountant, "tasks", r.json[0].id, { status: "done" })) === 1, r);
  check("Tasks", "Accountant cannot change someone else's task", untouched(await patch(accountant, "tasks", general.id, { status: "done" })), "hidden");

  // ---- Tasks: edit and delete ------------------------------------------------
  check("Tasks", "Manager edits a task in own project", rows(await patch(manager, "tasks", located.id, { title: `${runId} edited` })) === 1, "saved");
  r = await patch(manager, "tasks", located.id, { project_id: aUnlocated, assignee_id: null });
  check("Tasks", "Manager cannot move a task out of scope", refused(r), r);
  r = await patch(worker, "tasks", byWorker.id, { priority: "urgent" });
  check("Tasks", "Employee with write edits in own project", rows(r) === 1, r);
  check("Tasks", "Employee without delete permission cannot delete", untouched(await remove(worker, "tasks", byWorker.id)), "kept");
  r = await patch(owner, "tasks", general.id, { company_id: B });
  check("Tasks", "A task cannot move to another company", refused(r), r);
  check("Tasks", "Another company cannot edit", untouched(await patch(outsider, "tasks", general.id, { title: "x" })), "hidden");
  check("Tasks", "Another company cannot delete", untouched(await remove(outsider, "tasks", general.id)), "hidden");
  check("Tasks", "Manager deletes a task in own project", rows(await remove(manager, "tasks", located.id)) === 1, "deleted");

  const kept = await make(owner, "tasks", task({ project_id: aLocated, assignee_id: worker.id }));
  dbScript(`UPDATE public.company_members SET status = 'suspended' WHERE company_id = ${q(A)} AND user_id = ${q(worker.id)};`);
  check("Tasks", "A suspended assignee loses the task at once",
    !(await sees(worker, kept.id)) && untouched(await patch(worker, "tasks", kept.id, { status: "done" })), "hidden");
  r = await patch(owner, "tasks", kept.id, { title: `${runId} still editable` });
  check("Tasks", "Owner can still edit that task", rows(r) === 1, r);
  dbScript(`
    UPDATE public.company_members SET status = 'active' WHERE company_id = ${q(A)} AND user_id = ${q(worker.id)};
    INSERT INTO public.project_members (company_id, project_id, user_id)
    VALUES (${q(A)}, ${q(aLocated)}, ${q(worker.id)}), (${q(A)}, ${q(aUnlocated)}, ${q(worker.id)}) ON CONFLICT DO NOTHING;
  `);
  const leaving = await make(owner, "tasks", task({ assignee_id: plain.id }));
  dbScript(`DELETE FROM public.company_members WHERE company_id = ${q(A)} AND user_id = ${q(plain.id)};`);
  check("Tasks", "Removing a member keeps the task and clears the assignee",
    stored("tasks", leaving.id, "id") === leaving.id && stored("tasks", leaving.id, "assignee_id") === null, "unassigned");
  dbScript(`INSERT INTO public.company_members (company_id, user_id, role, status) VALUES (${q(A)}, ${q(plain.id)}, 'employee', 'active');`);

  // ---- Calendar ----------------------------------------------------------------
  const companyEvent = await make(owner, "calendar_events", event({ meeting_url: "https://meet.example.com/x" }));
  check("Calendar", "Company-wide event needs no location", companyEvent.location_id === null, "company-wide");
  const projectEvent = await make(manager, "calendar_events", event({ project_id: aLocated, event_type: "deadline" }));
  const a2Event = await make(owner, "calendar_events", event({ location_id: a2, event_type: "review" }));
  for (const type of ["milestone", "general"]) {
    r = await create(owner, "calendar_events", event({ event_type: type }));
    check("Calendar", `Type ${type} is accepted`, ok(r), r);
  }
  const seesEvent = async (user, id) => rows(await get(user, `calendar_events?id=eq.${id}`)) === 1;
  for (const [name, user, id, expected] of [
    ["Every active member sees company events", plain, companyEvent.id, true],
    ["Project member sees project events", worker, projectEvent.id, true],
    ["Others do not see project events", plain, projectEvent.id, false],
    ["Location events stay within the location", manager, a2Event.id, false],
    ["Accountant sees all events", accountant, a2Event.id, true],
    ["Suspended member sees no events", users.a_suspended, companyEvent.id, false],
    ["Another company sees no events", outsider, companyEvent.id, false],
  ]) {
    const actual = await seesEvent(user, id);
    check("Calendar", name, actual === expected, `visible=${actual}`);
  }
  for (const [name, user, body, code] of [
    ["employee without permission", plain, {}, "42501"],
    ["accountant", accountant, {}, "42501"],
    ["location-scoped manager company-wide", manager, {}, "42501"],
    ["manager at another location", manager, { location_id: a2 }, "42501"],
    ["another company", outsider, {}, "42501"],
    ["another company's project", owner, { project_id: bLocated }, "23503"],
    ["another company's location", owner, { location_id: b1 }, "23514"],
    ["end before start", owner, { ends_at: "2027-01-10T08:00:00Z" }, "23514"],
    ["a script link", owner, { meeting_url: "javascript:alert(1)" }, "23514"],
    ["an unknown type", owner, { event_type: "party" }, "23514"],
    ["a forged creator", owner, { created_by: admin.id }, "42501"],
  ]) {
    r = await create(user, "calendar_events", event(body));
    check("Calendar", `Create refused: ${name}`, refused(r, code), r);
  }
  check("Calendar", "Manager edits an event in own project", rows(await patch(manager, "calendar_events", projectEvent.id, { title: `${runId} moved` })) === 1, "saved");
  r = await patch(manager, "calendar_events", projectEvent.id, { project_id: null });
  check("Calendar", "Manager cannot make it company-wide", refused(r), r);
  check("Calendar", "Employee cannot edit a company event", untouched(await patch(plain, "calendar_events", companyEvent.id, { title: "x" })), "hidden");
  check("Calendar", "Employee cannot delete a company event", untouched(await remove(plain, "calendar_events", companyEvent.id)), "kept");
  check("Calendar", "Another company cannot delete it", untouched(await remove(outsider, "calendar_events", companyEvent.id)), "hidden");
  check("Calendar", "Owner deletes an event", rows(await remove(owner, "calendar_events", companyEvent.id)) === 1, "deleted");

  // ---- Dashboard summary ---------------------------------------------------------
  dbScript(`
    UPDATE public.companies SET settings = settings || '{"operating_model":"physical_retail"}' WHERE id = ${q(A)};
    INSERT INTO public.company_member_permissions (company_id, user_id, module, can_read)
    VALUES (${q(A)}, ${q(manager.id)}, 'orders', true);
  `);
  const sale = async (location, price, cancel) => {
    const made = await rpc(owner, "create_order_with_items", {
      p_company_id: A, p_location_id: location, p_payment_method: "cod",
      p_items: [{ quantity: 1, unit_price: price, item_title: "x" }],
    });
    if (!ok(made)) throw new Error(`Setup order failed: ${made.text}`);
    if (cancel) await patch(owner, "orders", made.json, { status: "cancelled" });
  };
  await sale(a1, 100);
  await sale(a2, 40);
  await sale(null, 5);
  await sale(a1, 999, true);
  const summary = async (user, company = A) => rpc(user, "get_dashboard_summary", { p_company_id: company, p_days: 30 });
  r = await summary(owner);
  const full = r.json || {};
  check("Dashboard", "Owner totals leave out the cancelled order",
    ok(r) && Number(full.orders.count) === 3 && Number(full.orders.value) === 145, r);
  check("Dashboard", "Unpaid cash on delivery is counted", Number(full.orders?.outstanding_cod) === 145, full.orders?.outstanding_cod);
  check("Dashboard", "Branch totals match", Number(full.locations?.find((l) => l.id === a1)?.value) === 100
    && Number(full.locations?.find((l) => l.id === a2)?.value) === 40, JSON.stringify(full.locations?.map((l) => l.value)));
  check("Dashboard", "Business type is returned", full.operating_model === "physical_retail", full.operating_model);
  const bi = await rpc(owner, "get_company_bi_summary", { p_company_id: A, p_days: 30 });
  check("Dashboard", "Sales match the Analytics page", Number(bi.json?.[0]?.gross_revenue) === Number(full.orders?.value), bi.json?.[0]?.gross_revenue);
  r = await summary(manager);
  check("Dashboard", "Location manager counts only own branch",
    ok(r) && Number(r.json.orders.value) === 100 && r.json.locations.length === 1, r);
  check("Dashboard", "Sections without permission are left out",
    ok(r) && r.json.expenses === null && r.json.inventory === null && r.json.integrations === null, r);
  r = await summary(plain);
  check("Dashboard", "Employee without permissions gets no money figures", ok(r) && r.json.orders === null && r.json.locations === null, r);
  check("Dashboard", "Another company is refused", refused(await summary(outsider)), "42501");
  check("Dashboard", "Suspended member is refused", refused(await summary(users.a_suspended)), "42501");
  check("Dashboard", "Signed-out visitors are refused", !ok(await rpc(null, "get_dashboard_summary", { p_company_id: A })), "refused");
  check("Dashboard", "Other company settings stay private", refused(await rpc(outsider, "get_company_operating_model", { p_company_id: A })), "42501");

  // ---- Lock contention --------------------------------------------------------------
  const contested = await make(owner, "tasks", task({ project_id: aLocated, assignee_id: worker.id }));
  const member = `company_id = ${q(A)} AND user_id = ${q(worker.id)}`;
  await runLockedRace({
    name: "Suspension overlaps a task update",
    queryPattern: "tasks",
    lockSql: `SELECT 1 FROM public.company_members WHERE ${member} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_members SET status = 'suspended' WHERE ${member};`,
    request: () => patch(worker, "tasks", contested.id, { status: "done" }),
    verify: () => {
      const value = stored("tasks", contested.id, "status");
      return { passed: value === "todo", expected: "suspension wins and the task is unchanged", actual: `status=${value}` };
    },
  });
  dbScript(`UPDATE public.company_members SET status = 'active' WHERE ${member};
    INSERT INTO public.project_members (company_id, project_id, user_id)
    VALUES (${q(A)}, ${q(aLocated)}, ${q(worker.id)}) ON CONFLICT DO NOTHING;`);
  await runLockedRace({
    name: "Permission revocation overlaps a new event",
    queryPattern: "calendar_events",
    lockSql: `SELECT 1 FROM public.company_member_permissions WHERE ${member} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_member_permissions SET can_write = false WHERE ${member};`,
    request: () => create(worker, "calendar_events", event({ project_id: aLocated, title: `${runId} raced` })),
    verify: (response) => {
      const n = Number(dbQuery(`SELECT count(*) AS n FROM public.calendar_events WHERE title = ${q(`${runId} raced`)};`)[0].n);
      return { passed: errorCode(response) === "42501" && n === 0, expected: "revocation wins and nothing is stored", actual: `rows=${n}` };
    },
  });
  await runLockedRace({
    name: "Assignee suspended while being given a task",
    queryPattern: "tasks",
    lockSql: `SELECT 1 FROM public.company_members WHERE ${member} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_members SET status = 'suspended' WHERE ${member};`,
    request: () => create(owner, "tasks", task({ assignee_id: worker.id, title: `${runId} late` })),
    verify: (response) => {
      const n = Number(dbQuery(`SELECT count(*) AS n FROM public.tasks WHERE title = ${q(`${runId} late`)};`)[0].n);
      return { passed: errorCode(response) === "23514" && n === 0, expected: "suspension wins and nothing is stored", actual: `rows=${n}` };
    },
  });
  for (const race of raceResults) check("Concurrency", race.name, race.result === "PASS", race.actual);
}

async function main() {
  const runId = makeRunId();
  let state = null;
  let cleanup;
  let error = null;
  try {
    const status = getStatus();
    state = await setupFixtures(status, runId);
    await run(status, state, runId);
  } catch (caught) {
    error = caught.message;
  } finally {
    try {
      cleanup = await cleanupFixtures(state || { runId });
    } catch (caught) {
      cleanup = { success: false, remaining: [caught.message] };
    }
  }
  const pass = results.filter((r) => r.result === "PASS").length;
  const fail = results.length - pass;
  const report = { runId, generatedAt: new Date().toISOString(), totals: { pass, fail }, error, cleanup, results };
  fs.writeFileSync(path.join(__dirname, "workspace-test-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(__dirname, "workspace-test-report.md"), [
    "# ASTRO projects, tasks, calendar and dashboard test report", "",
    `- Generated: ${report.generatedAt}`,
    `- Results: ${pass} PASS, ${fail} FAIL`,
    `- Stopped early: ${error || "no"}`,
    `- Cleanup: ${cleanup.success ? "PASS" : "FAIL"}`, "",
    "| Area | Test | Result |", "| --- | --- | --- |",
    ...results.map((r) => `| ${r.area} | ${r.name} | ${r.result} |`), "",
  ].join("\n"));
  console.log(`Workspace suite complete: PASS=${pass} FAIL=${fail}; error=${error || "none"}; cleanup=${cleanup.success}`);
  if (fail || error || !cleanup.success) {
    if (!cleanup.success) console.log(JSON.stringify(cleanup.remaining));
    process.exitCode = 1;
  }
}

main();
