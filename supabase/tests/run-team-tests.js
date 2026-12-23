// Team management: invitations, roles, scopes, permissions, suspension, removal
// and ownership. Checks go through real Auth users and PostgREST; administrative
// SQL is used only for setup and to verify results.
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
  const call = (user, method, route, body) =>
    restRequest(status, status.ANON_KEY, user ? user.token : null, method, `/rest/v1/${route}`, body, "return=representation");
  const rpc = (user, name, body = {}) => call(user, "POST", `rpc/${name}`, body);
  const refused = (r, code = "42501") => !ok(r) && errorCode(r) === code;
  const one = (sql) => dbQuery(sql)[0] || {};
  const memberWhere = (user, company = A) => `company_id = ${q(company)} AND user_id = ${q(user.id)}`;
  const member = (user) => one(`SELECT role, status, access_scope FROM public.company_members WHERE ${memberWhere(user)};`);
  const count = (table, where) => Number(one(`SELECT count(*) AS n FROM public.${table} WHERE ${where};`).n);
  const invitation = (id) => one(`SELECT status, role, access_scope, email FROM public.company_invitations WHERE id = ${q(id)};`);

  const owner = users.a_owner;
  const admin = users.a_admin;
  const manager = users.a_manager;
  const accountant = users.a_accountant;
  const worker = users.a_employee;
  const plain = users.a_employee_ungranted;
  const outsider = users.b_owner;
  const guest = users.b_member; // works for company B; invited to A below

  const invite = (user, email, role = "employee", extra = {}) => rpc(user, "invite_company_member", {
    p_company_id: A, p_email: email, p_role: role, ...extra,
  });
  const update = (user, target, role, extra = {}) => rpc(user, "update_company_member", {
    p_company_id: A, p_user_id: target.id, p_role: role, p_access_scope: "location_scoped",
    p_location_ids: [], p_permissions: [], ...extra,
  });
  const setActive = (user, target, active) => rpc(user, "set_company_member_active", {
    p_company_id: A, p_user_id: target.id, p_active: active });
  const remove = (user, target) => rpc(user, "remove_company_member", { p_company_id: A, p_user_id: target.id });
  const mustInvite = async (user, email, role, extra) => {
    const r = await invite(user, email, role, extra);
    if (!ok(r)) throw new Error(`Setup invitation failed: ${r.text}`);
    return r.json;
  };
  const accept = (user, id) => rpc(user, "accept_company_invitation", { p_invitation_id: id });
  let r;

  // ---- Reading the team ------------------------------------------------------
  r = await rpc(owner, "get_company_team", { p_company_id: A });
  check("Team list", "Owner sees every member, also suspended ones", rows(r) === 10, `${rows(r)} rows`);
  check("Team list", "It has emails, locations and permissions",
    r.json.some((m) => m.user_id === worker.id && m.email === worker.email && m.location_ids[0] === a1 && Array.isArray(m.permissions)), "present");
  check("Team list", "Admin sees it", rows(await rpc(admin, "get_company_team", { p_company_id: A })) === 10, "10 rows");
  for (const [name, user] of [["Manager", manager], ["Accountant", accountant], ["Employee", worker],
    ["Suspended member", users.a_suspended], ["Pending member", users.a_pending], ["Another company", outsider]]) {
    check("Team list", `Refused: ${name}`, refused(await rpc(user, "get_company_team", { p_company_id: A })), "42501");
  }
  for (const [name, body] of [["get_company_team", { p_company_id: A }], ["get_my_invitations", {}],
    ["invite_company_member", { p_company_id: A, p_email: "x@local.test", p_role: "employee" }],
    ["accept_company_invitation", { p_invitation_id: A }], ["remove_company_member", { p_company_id: A, p_user_id: worker.id }],
    ["update_company_member", { p_company_id: A, p_user_id: worker.id, p_role: "admin", p_access_scope: "company_wide", p_location_ids: [], p_permissions: [] }]]) {
    r = await rpc(null, name, body);
    check("Team list", `Signed-out visitors cannot call ${name}`, !ok(r), r);
  }

  // ---- Sending invitations -----------------------------------------------------
  for (const [name, user] of [["Manager", manager], ["Accountant", accountant], ["Employee", worker],
    ["Suspended member", users.a_suspended], ["Another company", outsider]]) {
    r = await invite(user, `${runId}_x@local.test`);
    check("Invite", `Refused: ${name}`, refused(r), r);
  }
  check("Invite", "Admin cannot invite an admin", refused(await invite(admin, `${runId}_x@local.test`, "admin")), "42501");
  check("Invite", "Nobody can invite an owner", refused(await invite(owner, `${runId}_x@local.test`, "owner")), "42501");
  for (const bad of ["", "nobody", "a b@local.test", "@local.test"]) {
    check("Invite", `Invalid email refused: "${bad}"`, refused(await invite(owner, bad), "22023"), "22023");
  }
  check("Invite", "Active member refused", refused(await invite(owner, worker.email), "23505"), "23505");
  check("Invite", "Suspended member refused", refused(await invite(owner, users.a_suspended.email), "23505"), "23505");
  check("Invite", "Location of another company refused",
    refused(await invite(owner, guest.email, "employee", { p_location_ids: [b1] }), "23514"), "23514");
  r = await invite(owner, guest.email, "employee", { p_permissions: [{ module: "everything", can_read: true }] });
  check("Invite", "Unknown module refused", !ok(r), r);
  r = await invite(owner, guest.email, "employee", { p_permissions: { module: "orders" } });
  check("Invite", "Permissions must be a list", refused(r, "22023"), r);

  const first = await mustInvite(admin, `  ${guest.email.toUpperCase()} `, "manager", {
    p_location_ids: [a1, a2],
    p_permissions: [{ module: "orders", can_write: true }, { module: "finance" }],
  });
  check("Invite", "Email is stored trimmed and in lower case", invitation(first).email === guest.email, invitation(first).email);
  check("Invite", "Duplicate refused", refused(await invite(owner, guest.email), "23505"), "23505");
  check("Invite", "Owner reads invitations", rows(await call(owner, "GET", `company_invitations?id=eq.${first}`)) === 1, "1 row");
  for (const [name, user] of [["Manager", manager], ["Employee", worker], ["Another company", outsider], ["The invited person", guest]]) {
    check("Invite", `Table hidden from: ${name}`, rows(await call(user, "GET", "company_invitations?select=id")) === 0, "0 rows");
  }
  for (const [name, method, route, body] of [
    ["insert", "POST", "company_invitations", { company_id: A, email: "x@local.test", role: "employee", access_scope: "company_wide" }],
    ["update", "PATCH", `company_invitations?id=eq.${first}`, { role: "admin" }],
    ["delete", "DELETE", `company_invitations?id=eq.${first}`, undefined],
  ]) {
    r = await call(owner, method, route, body);
    check("Invite", `No direct ${name}, even for the owner`, refused(r), r);
  }

  // ---- Answering invitations ------------------------------------------------------
  r = await rpc(guest, "get_my_invitations");
  check("Accept", "The invited person sees it", rows(r) === 1 && r.json[0].id === first && r.json[0].role === "manager", r);
  check("Accept", "Other people do not", rows(await rpc(outsider, "get_my_invitations")) === 0, "0 rows");
  check("Accept", "Another account cannot accept it", refused(await accept(outsider, first)), "42501");
  check("Accept", "An unknown invitation is refused the same way", refused(await accept(outsider, B)), "42501");
  check("Accept", "Another account cannot decline it",
    refused(await rpc(outsider, "decline_company_invitation", { p_invitation_id: first }), "22023"), "22023");
  dbScript(`UPDATE auth.users SET email_confirmed_at = NULL WHERE id = ${q(guest.id)};`);
  check("Accept", "An unconfirmed email sees nothing", rows(await rpc(guest, "get_my_invitations")) === 0, "0 rows");
  check("Accept", "An unconfirmed email cannot accept", refused(await accept(guest, first)), "42501");
  dbScript(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = ${q(guest.id)};
    UPDATE public.locations SET is_active = false WHERE id = ${q(a2)};`);
  r = await accept(guest, first);
  check("Accept", "The invited person joins", ok(r) && r.json === A, r);
  check("Accept", "With the role and scope of the invitation",
    member(guest).role === "manager" && member(guest).access_scope === "location_scoped" && member(guest).status === "active", JSON.stringify(member(guest)));
  check("Accept", "A location closed in the meantime is skipped",
    count("location_members", memberWhere(guest)) === 1 && count("location_members", `${memberWhere(guest)} AND location_id = ${q(a1)}`) === 1, "only A1");
  check("Accept", "Writing includes reading, and empty modules are dropped",
    count("company_member_permissions", memberWhere(guest)) === 1 &&
    count("company_member_permissions", `${memberWhere(guest)} AND module = 'orders' AND can_read AND can_write AND NOT can_delete`) === 1, "orders only");
  dbScript(`UPDATE public.locations SET is_active = true WHERE id = ${q(a2)};`);
  check("Accept", "It is marked as accepted", invitation(first).status === "accepted", invitation(first).status);
  check("Accept", "It cannot be used twice", refused(await accept(guest, first), "22023"), "22023");
  check("Accept", "The other company is unchanged", count("company_members", `${memberWhere(guest, B)} AND role = 'employee'`) === 1, "employee in B");
  check("Accept", "The new member sees the company", rows(await call(guest, "GET", `companies?id=eq.${A}&select=id`)) === 1, "1 row");

  check("Remove", "Admin removes the manager", ok(await remove(admin, guest)), "removed");
  check("Remove", "Locations and permissions go too",
    count("location_members", memberWhere(guest)) + count("company_member_permissions", memberWhere(guest)) === 0, "0 rows");
  check("Remove", "Access ends at once", rows(await call(guest, "GET", `companies?id=eq.${A}&select=id`)) === 0, "0 rows");
  check("Remove", "An old invitation does not bring them back", refused(await accept(guest, first), "22023"), "22023");

  const second = await mustInvite(owner, guest.email, "employee");
  check("Revoke", "Manager cannot revoke", refused(await rpc(manager, "revoke_company_invitation", { p_invitation_id: second })), "42501");
  check("Revoke", "Another company cannot revoke", refused(await rpc(outsider, "revoke_company_invitation", { p_invitation_id: second })), "42501");
  check("Revoke", "Admin revokes", ok(await rpc(admin, "revoke_company_invitation", { p_invitation_id: second })), "revoked");
  check("Revoke", "A revoked invitation cannot be accepted", refused(await accept(guest, second), "22023"), "22023");
  check("Revoke", "It cannot be revoked twice",
    refused(await rpc(admin, "revoke_company_invitation", { p_invitation_id: second }), "22023"), "22023");

  const third = await mustInvite(owner, guest.email, "employee");
  dbScript(`UPDATE public.company_invitations SET expires_at = now() - interval '1 minute' WHERE id = ${q(third)};`);
  check("Expiry", "An expired invitation is not shown", rows(await rpc(guest, "get_my_invitations")) === 0, "0 rows");
  check("Expiry", "It cannot be accepted", refused(await accept(guest, third), "22023"), "22023");
  const fourth = await mustInvite(owner, guest.email, "admin");
  check("Expiry", "A new one can be sent after that", invitation(third).status === "revoked" && invitation(fourth).status === "pending", "renewed");
  check("Revoke", "Admin cannot revoke an admin's invitation",
    refused(await rpc(admin, "revoke_company_invitation", { p_invitation_id: fourth })), "42501");
  check("Decline", "The invited person declines", ok(await rpc(guest, "decline_company_invitation", { p_invitation_id: fourth })), "declined");
  check("Decline", "A declined invitation cannot be accepted", refused(await accept(guest, fourth), "22023"), "22023");

  const fifth = await mustInvite(admin, guest.email, "employee");
  dbScript(`UPDATE public.company_members SET role = 'employee' WHERE ${memberWhere(admin)};`);
  check("Accept", "Stops working when the sender loses the admin role", refused(await accept(guest, fifth), "22023"), "22023");
  dbScript(`UPDATE public.company_members SET role = 'admin' WHERE ${memberWhere(admin)};`);
  dbScript(`INSERT INTO public.company_members (company_id, user_id, role, status) VALUES (${q(A)}, ${q(guest.id)}, 'employee', 'suspended');`);
  check("Accept", "Cannot lift a suspension", refused(await accept(guest, fifth), "23505") && member(guest).status === "suspended", member(guest).status);
  dbScript(`DELETE FROM public.company_members WHERE ${memberWhere(guest)};
    UPDATE public.company_invitations SET status = 'revoked' WHERE id = ${q(fifth)};`);

  // ---- Changing roles and access ----------------------------------------------------
  const orders = [{ module: "orders", can_read: true, can_write: true }];
  for (const [name, user, target, role] of [
    ["Employee promoting themselves", worker, worker, "admin"],
    ["Manager promoting themselves", manager, manager, "admin"],
    ["Admin changing themselves", admin, admin, "owner"],
    ["Owner changing themselves", owner, owner, "admin"],
    ["Manager changing an employee", manager, worker, "manager"],
    ["Admin making an admin", admin, worker, "admin"],
    ["Admin making an owner", admin, worker, "owner"],
    ["Owner making a second owner", owner, worker, "owner"],
    ["Admin changing the owner", admin, owner, "employee"],
    ["Suspended member", users.a_suspended, worker, "employee"],
    ["Another company's owner", outsider, worker, "employee"],
  ]) {
    r = await update(user, target, role, { p_permissions: orders });
    check("Update", `Refused: ${name}`, refused(r), r);
  }
  check("Update", "Nothing was changed by those", member(worker).role === "employee" && member(owner).role === "owner" &&
    count("company_member_permissions", memberWhere(worker)) === 0, "unchanged");
  r = await rpc(outsider, "update_company_member", { p_company_id: B, p_user_id: worker.id, p_role: "employee",
    p_access_scope: "company_wide", p_location_ids: [], p_permissions: [] });
  check("Update", "A person outside the team is refused", refused(r, "22023"), r);

  r = await update(admin, worker, "employee", { p_location_ids: [a2], p_permissions: orders });
  check("Update", "Admin changes an employee's locations and permissions", ok(r) &&
    count("location_members", `${memberWhere(worker)} AND location_id = ${q(a2)}`) === 1 && count("location_members", memberWhere(worker)) === 1 &&
    count("company_member_permissions", memberWhere(worker)) === 1, r);
  r = await update(admin, worker, "manager", { p_location_ids: [b1], p_permissions: [] });
  check("Update", "A refused change leaves everything as it was", refused(r, "23514") && member(worker).role === "employee" &&
    count("company_member_permissions", memberWhere(worker)) === 1, r);
  check("Update", "Owner makes an admin", ok(await update(owner, worker, "admin", { p_location_ids: [a1], p_permissions: orders })) &&
    member(worker).role === "admin" && member(worker).access_scope === "company_wide", JSON.stringify(member(worker)));
  check("Update", "Admins keep no separate grants",
    count("company_member_permissions", memberWhere(worker)) + count("location_members", memberWhere(worker)) === 0, "0 rows");
  check("Update", "Admin cannot change another admin", refused(await update(admin, worker, "employee")), "42501");
  check("Update", "Admin cannot suspend another admin", refused(await setActive(admin, worker, false)), "42501");
  check("Update", "Admin cannot remove another admin", refused(await remove(admin, worker)), "42501");
  check("Update", "Owner takes the admin role back",
    ok(await update(owner, worker, "employee", { p_location_ids: [a1] })) && member(worker).role === "employee" && member(worker).access_scope === "location_scoped", JSON.stringify(member(worker)));
  dbScript(`UPDATE public.locations SET is_active = false WHERE id = ${q(a2)};`);
  check("Update", "A closed location cannot be given", refused(await update(owner, worker, "employee", { p_location_ids: [a1, a2] }), "23514"), "23514");
  dbScript(`UPDATE public.locations SET is_active = true WHERE id = ${q(a2)};`);
  for (const [name, table, body] of [
    ["role", "company_members", { role: "admin" }], ["status", "company_members", { status: "suspended" }]]) {
    r = await call(owner, "PATCH", `${table}?user_id=eq.${worker.id}&company_id=eq.${A}`, body);
    check("Update", `No direct write to ${name}`, refused(r), r);
  }

  // ---- Suspending, removing and ownership ----------------------------------------------
  for (const [name, user, target] of [["Manager", manager, worker], ["Themselves", admin, admin],
    ["Admin on the owner", admin, owner], ["The last owner themselves", owner, owner], ["Another company", outsider, worker]]) {
    check("Suspend", `Suspend refused: ${name}`, refused(await setActive(user, target, false)), "42501");
    check("Remove", `Remove refused: ${name}`, refused(await remove(user, target)), "42501");
  }
  await update(owner, worker, "employee", { p_location_ids: [a1], p_permissions: orders });
  check("Suspend", "Admin suspends an employee", ok(await setActive(admin, worker, false)) && member(worker).status === "suspended", member(worker).status);
  check("Suspend", "Access ends at once", rows(await call(worker, "GET", `companies?id=eq.${A}&select=id`)) === 0, "0 rows");
  check("Suspend", "They leave their project teams", count("project_members", memberWhere(worker)) === 0, "0 rows");
  check("Suspend", "Their access cannot be edited meanwhile", refused(await update(admin, worker, "manager"), "22023"), "22023");
  check("Suspend", "Reactivation restores their access", ok(await setActive(admin, worker, true)) && member(worker).status === "active" &&
    count("company_member_permissions", memberWhere(worker)) === 1 && count("location_members", memberWhere(worker)) === 1, "restored");
  check("Suspend", "A pending membership cannot be activated this way", refused(await setActive(owner, users.a_pending, true), "22023"), "22023");

  r = await call(owner, "POST", "tasks", { company_id: A, title: `${runId} task`, assignee_id: plain.id });
  const taskId = r.json[0].id;
  check("Remove", "Admin removes an employee", ok(await remove(admin, plain)) && member(plain).role === undefined, "removed");
  check("Remove", "Their task stays, unassigned", count("tasks", `id = ${q(taskId)} AND assignee_id IS NULL`) === 1, "unassigned");
  check("Transfer", "Admin cannot transfer ownership", refused(await rpc(admin, "transfer_company_ownership",
    { p_company_id: A, p_new_owner_user_id: worker.id })), "42501");
  check("Transfer", "Owner transfers and becomes an admin", ok(await rpc(owner, "transfer_company_ownership",
    { p_company_id: A, p_new_owner_user_id: admin.id })) && member(admin).role === "owner" && member(owner).role === "admin", "swapped");
  check("Transfer", "The former owner cannot manage the new one", refused(await remove(owner, admin)), "42501");
  await rpc(admin, "transfer_company_ownership", { p_company_id: A, p_new_owner_user_id: owner.id });

  // ---- Lock contention ---------------------------------------------------------------------
  await runLockedRace({
    name: "Admin is demoted while changing an employee",
    queryPattern: "update_company_member",
    lockSql: `SELECT 1 FROM public.company_members WHERE ${memberWhere(admin)} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_members SET role = 'employee' WHERE ${memberWhere(admin)};`,
    request: () => update(admin, worker, "manager"),
    verify: (response) => ({ passed: errorCode(response) === "42501" && member(worker).role === "employee",
      expected: "demotion wins", actual: `role=${member(worker).role}` }),
  });
  dbScript(`UPDATE public.company_members SET role = 'admin' WHERE ${memberWhere(admin)};`);
  await runLockedRace({
    name: "Employee becomes an admin while an admin removes them",
    queryPattern: "remove_company_member",
    lockSql: `SELECT 1 FROM public.company_members WHERE ${memberWhere(worker)} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_members SET role = 'admin' WHERE ${memberWhere(worker)};`,
    request: () => remove(admin, worker),
    verify: (response) => ({ passed: errorCode(response) === "42501" && member(worker).role === "admin",
      expected: "the new role is respected", actual: `role=${member(worker).role}` }),
  });
  const raced = await mustInvite(owner, guest.email, "employee");
  await runLockedRace({
    name: "Invitation is revoked while being accepted",
    queryPattern: "accept_company_invitation",
    lockSql: `SELECT 1 FROM public.company_invitations WHERE id = ${q(raced)} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_invitations SET status = 'revoked' WHERE id = ${q(raced)};`,
    request: () => accept(guest, raced),
    verify: (response) => ({ passed: errorCode(response) === "22023" && member(guest).role === undefined,
      expected: "revocation wins", actual: `member=${member(guest).role || "no"}` }),
  });
  const senderRace = await mustInvite(admin, guest.email, "employee");
  await runLockedRace({
    name: "Sender is suspended while the invitation is accepted",
    queryPattern: "accept_company_invitation",
    lockSql: `SELECT 1 FROM public.company_members WHERE ${memberWhere(admin)} FOR UPDATE;`,
    resolutionSql: `UPDATE public.company_members SET status = 'suspended' WHERE ${memberWhere(admin)};`,
    request: () => accept(guest, senderRace),
    verify: (response) => ({ passed: errorCode(response) === "22023" && member(guest).role === undefined,
      expected: "suspension wins", actual: `member=${member(guest).role || "no"}` }),
  });
  for (const race of raceResults) check("Concurrency", race.name, race.result === "PASS", race.actual);

  const twice = await Promise.all([1, 2, 3].map(() => invite(owner, `${runId}_same@local.test`)));
  check("Concurrency", "Three invitations at once leave one", twice.filter(ok).length === 1 &&
    count("company_invitations", `company_id = ${q(A)} AND email = ${q(`${runId}_same@local.test`)} AND status = 'pending'`) === 1,
    twice.map((x) => x.status).join(","));
  dbScript(`UPDATE public.company_members SET status = 'active' WHERE ${memberWhere(admin)};`);
  const answers = await Promise.all([1, 2, 3].map(() => accept(guest, senderRace)));
  check("Concurrency", "Three acceptances at once join once", answers.filter(ok).length === 1 &&
    count("company_members", memberWhere(guest)) === 1, answers.map((x) => x.status).join(","));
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
  fs.writeFileSync(path.join(__dirname, "team-test-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(__dirname, "team-test-report.md"), [
    "# ASTRO team, invitations and permissions test report", "",
    `- Generated: ${report.generatedAt}`,
    `- Results: ${pass} PASS, ${fail} FAIL`,
    `- Stopped early: ${error || "no"}`,
    `- Cleanup: ${cleanup.success ? "PASS" : "FAIL"}`, "",
    "| Area | Test | Result |", "| --- | --- | --- |",
    ...results.map((r) => `| ${r.area} | ${r.name} | ${r.result} |`), "",
  ].join("\n"));
  console.log(`Team suite complete: PASS=${pass} FAIL=${fail}; error=${error || "none"}; cleanup=${cleanup.success}`);
  if (fail || error || !cleanup.success) {
    if (!cleanup.success) console.log(JSON.stringify(cleanup.remaining));
    process.exitCode = 1;
  }
}

main();
