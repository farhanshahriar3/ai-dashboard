// Real lock contention for permissions, stock, order status and imports.
// A psql session holds a row lock, the API requests are confirmed as waiting on
// it, and only then is the lock released.
const fs = require("node:fs");
const path = require("node:path");
const { dbAdmin, dbQuery, getStatus, makeRunId, restRequest } = require("./lib");
const { cleanupFixtures } = require("./cleanup-fixtures");
const { setupFixtures } = require("./setup-fixtures");
const {
  PsqlSession, errorCode, results, runLockedRace, sqlLiteral: q, waitForBlockers,
} = require("./run-concurrency-tests");

const ok = (r) => r.status >= 200 && r.status < 300;
const describe = (list) => list.map((r) => `${r.status}${errorCode(r) ? `/${errorCode(r)}` : ""}`).join(", ");

// Two API requests queue behind one held row, then run against each other.
async function runPairRace({ name, lockSql, queryPattern, requests, verify, expected }) {
  const holder = new PsqlSession();
  let passed = false;
  let actual;
  try {
    await holder.execute(`BEGIN;\n${lockSql}`);
    const pid = await holder.backendPid();
    const pending = Promise.all(requests.map((send) => send()));
    const waiters = await waitForBlockers(pid, 1, 10000, queryPattern);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await holder.execute("COMMIT;");
    const responses = await pending;
    const outcome = verify(responses);
    passed = waiters.length >= 1 && outcome.passed;
    actual = `waiters=${waiters.length}; HTTP ${describe(responses)}; ${outcome.actual}`;
  } catch (error) {
    actual = error.message;
  } finally {
    if (!holder.closed) {
      try { await holder.execute("ROLLBACK;"); } catch { /* already finished */ }
      await holder.close();
    }
  }
  results.push({ name, result: passed ? "PASS" : "FAIL", expected, actual });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}: ${actual}`);
}

async function scenarios(status, state, runId) {
  const key = status.ANON_KEY;
  const A = state.company.a;
  const a1 = state.location.a1;
  const owner = state.users.a_owner;
  const employee = state.users.a_concurrent_employee;
  const send = (user, method, route, body, prefer) =>
    restRequest(status, key, user.token, method, `/rest/v1/${route}`, body, prefer);
  const rpc = (user, name, body) => send(user, "POST", `rpc/${name}`, body);
  const must = async (promise) => {
    const r = await promise;
    if (!ok(r)) throw new Error(`Setup request failed: ${r.text}`);
    return r.json;
  };

  dbAdmin(`
    INSERT INTO public.company_member_permissions (company_id, user_id, module, can_read, can_write)
    VALUES (${q(A)}, ${q(employee.id)}, 'orders', true, true), (${q(A)}, ${q(employee.id)}, 'customers', true, true);
  `);
  const product = (await must(send(owner, "POST", "products", { company_id: A, name: `${runId} race` }, "return=representation")))[0].id;
  let serial = 0;
  const variantWith = async (quantity) => {
    serial += 1;
    const id = (await must(send(owner, "POST", "product_variants", {
      company_id: A, product_id: product, sku: `${runId}-${serial}`, title: "race", selling_price: 10,
    }, "return=representation")))[0].id;
    await must(rpc(owner, "adjust_inventory_stock", {
      p_company_id: A, p_variant_id: id, p_delta: quantity, p_movement_type: "initial",
    }));
    return id;
  };
  const placeOrder = (variant, quantity) => rpc(owner, "create_order_with_items", {
    p_company_id: A, p_items: [{ variant_id: variant, quantity }],
  });
  const balance = (variant) => {
    const row = dbQuery(`SELECT on_hand, reserved FROM public.inventory_balances WHERE variant_id = ${q(variant)};`)[0];
    return `${row.on_hand}/${row.reserved}`;
  };
  const holdBalance = (variant) => `SELECT 1 FROM public.inventory_balances WHERE variant_id = ${q(variant)} FOR UPDATE;`;
  const holdOrder = (id) => `SELECT 1 FROM public.orders WHERE id = ${q(id)} FOR UPDATE;`;
  const setStatus = (id, value) => () =>
    send(owner, "PATCH", `orders?id=eq.${id}&select=id`, { status: value }, "return=representation");

  await runLockedRace({
    name: "Permission revocation overlaps a write",
    queryPattern: "customers",
    lockSql: `SELECT 1 FROM public.company_member_permissions WHERE company_id = ${q(A)} AND user_id = ${q(employee.id)} FOR UPDATE;`,
    resolutionSql: `DELETE FROM public.company_member_permissions WHERE company_id = ${q(A)} AND user_id = ${q(employee.id)} AND module = 'customers';
      UPDATE public.company_member_permissions SET can_write = false WHERE company_id = ${q(A)} AND user_id = ${q(employee.id)};`,
    request: () => send(employee, "POST", "customers", { company_id: A, full_name: `${runId} revoked` }),
    verify: (r) => {
      const rows = Number(dbQuery(`SELECT count(*) AS n FROM public.customers WHERE company_id = ${q(A)};`)[0].n);
      return { passed: errorCode(r) === "42501" && rows === 0, expected: "revocation wins and nothing is stored", actual: `rows=${rows}` };
    },
  });

  dbAdmin(`UPDATE public.company_member_permissions SET can_write = true WHERE company_id = ${q(A)} AND user_id = ${q(employee.id)};`);
  await runLockedRace({
    name: "Location deactivation overlaps order creation",
    queryPattern: "create_order_with_items",
    lockSql: `UPDATE public.locations SET is_active = false WHERE id = ${q(a1)};`,
    resolutionSql: "",
    request: () => rpc(employee, "create_order_with_items", {
      p_company_id: A, p_location_id: a1, p_items: [{ quantity: 1, unit_price: 1, item_title: "x" }],
    }),
    verify: (r) => {
      const rows = Number(dbQuery(`SELECT count(*) AS n FROM public.orders WHERE company_id = ${q(A)};`)[0].n);
      return { passed: errorCode(r) === "42501" && rows === 0, expected: "deactivation wins and no order is stored", actual: `orders=${rows}` };
    },
  });

  const last = await variantWith(1);
  await runPairRace({
    name: "Two simultaneous orders for the last unit",
    expected: "one order succeeds, one gets 23514, nothing is oversold",
    lockSql: holdBalance(last),
    queryPattern: "create_order_with_items",
    requests: [() => placeOrder(last, 1), () => placeOrder(last, 1)],
    verify: (list) => ({
      passed: list.filter(ok).length === 1 && list.some((r) => errorCode(r) === "23514") && balance(last) === "1/1",
      actual: `stock=${balance(last)}`,
    }),
  });

  const adjusted = await variantWith(5);
  const remove3 = () => rpc(owner, "adjust_inventory_stock", { p_company_id: A, p_variant_id: adjusted, p_delta: -3 });
  await runPairRace({
    name: "Two simultaneous stock adjustments",
    expected: "only one removal fits, stock stays at 2",
    lockSql: holdBalance(adjusted),
    queryPattern: "adjust_inventory_stock",
    requests: [remove3, remove3],
    verify: (list) => ({
      passed: list.filter(ok).length === 1 && list.some((r) => errorCode(r) === "23514") && balance(adjusted) === "2/0",
      actual: `stock=${balance(adjusted)}`,
    }),
  });

  const twice = await variantWith(5);
  const twiceOrder = await must(placeOrder(twice, 2));
  await must(placeOrder(twice, 1));
  await runPairRace({
    name: "The same order cancelled twice at once",
    expected: "its reservation is released exactly once",
    lockSql: holdOrder(twiceOrder),
    queryPattern: "orders",
    requests: [setStatus(twiceOrder, "cancelled"), setStatus(twiceOrder, "cancelled")],
    verify: () => ({ passed: balance(twice) === "5/1", actual: `stock=${balance(twice)}` }),
  });

  const contested = await variantWith(5);
  const contestedOrder = await must(placeOrder(contested, 2));
  await runPairRace({
    name: "Shipping overlaps cancelling the same order",
    expected: "one wins, the other gets 23514, and stock matches the winner",
    lockSql: holdOrder(contestedOrder),
    queryPattern: "orders",
    requests: [setStatus(contestedOrder, "shipped"), setStatus(contestedOrder, "cancelled")],
    verify: (list) => {
      const final = dbQuery(`SELECT status FROM public.orders WHERE id = ${q(contestedOrder)};`)[0].status;
      const stock = balance(contested);
      return {
        passed: list.filter(ok).length === 1 && list.some((r) => errorCode(r) === "23514")
          && stock === (final === "shipped" ? "3/0" : "5/0"),
        actual: `final=${final}; stock=${stock}`,
      };
    },
  });

  const returning = await variantWith(5);
  const returningOrder = await must(placeOrder(returning, 2));
  await must(setStatus(returningOrder, "delivered")());
  await runPairRace({
    name: "The same order returned twice at once",
    expected: "stock is not restored automatically, so it cannot be restored twice",
    lockSql: holdOrder(returningOrder),
    queryPattern: "orders",
    requests: [setStatus(returningOrder, "returned"), setStatus(returningOrder, "returned")],
    verify: (list) => ({ passed: list.every(ok) && balance(returning) === "3/0", actual: `stock=${balance(returning)}` }),
  });

  const connection = (await must(send(owner, "POST", "integration_connections?select=id", {
    company_id: A, provider_key: "csv_orders", display_name: "race", category: "csv", status: "active",
  }, "return=representation")))[0].id;
  const importRow = () => rpc(owner, "import_external_orders", {
    p_company_id: A, p_connection_id: connection,
    p_rows: [{ external_id: "race-1", order_number: "RACE-1", total_amount: "10" }],
  });
  await runPairRace({
    name: "The same import submitted twice at once",
    expected: "both finish, one imports and one skips, one order exists",
    lockSql: `SELECT 1 FROM public.integration_connections WHERE id = ${q(connection)} FOR UPDATE;`,
    queryPattern: "import_external_orders",
    requests: [importRow, importRow],
    verify: (list) => {
      const rows = Number(dbQuery(`SELECT count(*) AS n FROM public.orders WHERE company_id = ${q(A)} AND external_id = 'race-1';`)[0].n);
      const sum = (field) => list.reduce((n, r) => n + Number((r.json && r.json[field]) || 0), 0);
      return { passed: list.every(ok) && sum("imported") === 1 && sum("skipped") === 1 && rows === 1, actual: `orders=${rows}` };
    },
  });

  // No webhook endpoint exists yet, so this proves only the database rule it will rely on.
  const left = new PsqlSession();
  const right = new PsqlSession();
  try {
    const event = `INSERT INTO public.integration_webhook_events (company_id, connection_id, external_event_id, event_type)
      VALUES (${q(A)}, ${q(connection)}, 'evt-1', 'order') ON CONFLICT DO NOTHING RETURNING external_event_id;`;
    await left.execute("BEGIN;");
    const firstInsert = await left.execute(event);
    const secondInsert = right.execute(event);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await left.execute("COMMIT;");
    const passed = firstInsert.includes("evt-1") && !(await secondInsert).includes("evt-1");
    results.push({
      name: "Duplicate webhook delivery at the database", result: passed ? "PASS" : "FAIL",
      expected: "the second copy of an event is ignored", actual: passed ? "one event stored" : "duplicate accepted",
    });
    console.log(`${passed ? "PASS" : "FAIL"} Duplicate webhook delivery at the database`);
  } finally {
    await left.close();
    await right.close();
  }
}

async function main() {
  const runId = makeRunId();
  let state;
  let cleanup = { success: false };
  try {
    const status = getStatus();
    state = await setupFixtures(status, runId);
    await scenarios(status, state, runId);
  } catch (error) {
    results.push({ name: "Suite execution", result: "FAIL", expected: "all scenarios run", actual: error.message });
    console.log(`FAIL Suite execution: ${error.message}`);
  } finally {
    try {
      cleanup = await cleanupFixtures(state || { runId });
    } catch (error) {
      console.log(`Cleanup failed: ${error.message}`);
    }
  }
  const pass = results.filter((r) => r.result === "PASS").length;
  const fail = results.length - pass;
  const generatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(__dirname, "commerce-concurrency-test-report.json"),
    `${JSON.stringify({ runId, generatedAt, totals: { pass, fail }, cleanup, results }, null, 2)}\n`);
  fs.writeFileSync(path.join(__dirname, "commerce-concurrency-test-report.md"), [
    "# ASTRO commerce concurrency test report", "",
    `- Generated: ${generatedAt}`, `- Results: ${pass} PASS, ${fail} FAIL`,
    `- Cleanup: ${cleanup.success ? "PASS" : "FAIL"}`, "",
    "| Test | Result | Expected |", "| --- | --- | --- |",
    ...results.map((r) => `| ${r.name} | ${r.result} | ${r.expected} |`), "",
  ].join("\n"));
  console.log(`Commerce concurrency suite complete: PASS=${pass} FAIL=${fail}; cleanup=${cleanup.success}`);
  if (fail || !cleanup.success) process.exitCode = 1;
}

main();
