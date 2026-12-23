// Tenant, scope, permission, provenance, stock, import and reporting rules for
// the commerce tables. Every check goes through real Auth users and PostgREST;
// administrative SQL is used only for setup and to verify the stored result.
const fs = require("node:fs");
const path = require("node:path");
const { dbQuery, dbScript, getStatus, makeRunId, restRequest } = require("./lib");
const { setupFixtures } = require("./setup-fixtures");
const { cleanupFixtures } = require("./cleanup-fixtures");

const results = [];
const q = (value) => (value === null ? "NULL" : `'${String(value).replace(/'/g, "''")}'`);
const ok = (r) => r.status >= 200 && r.status < 300;
const denied = (r) => [400, 401, 403, 404, 409].includes(r.status);
const code = (r) => (r.json && r.json.code) || "";
const count = (r) => (ok(r) && Array.isArray(r.json) ? r.json.length : -1);

function check(area, name, passed, actual) {
  const detail = typeof actual === "object" && actual && "status" in actual
    ? `HTTP ${actual.status} ${code(actual)} ${String(actual.text || "").slice(0, 160)}`.trim()
    : String(actual);
  results.push({ area, name, result: passed ? "PASS" : "FAIL", actual: detail });
  if (!passed) console.log(`FAIL [${area}] ${name}: ${detail}`);
}

async function run(status, state, runId) {
  const key = status.ANON_KEY;
  const { users } = state;
  const A = state.company.a;
  const B = state.company.b;
  const { a1, a2, b1 } = state.location;
  const call = (user, method, route, body, prefer) =>
    restRequest(status, key, user.token, method, `/rest/v1/${route}`, body, prefer);
  const get = (user, route) => call(user, "GET", route);
  const patch = (user, route, body) => call(user, "PATCH", route, body, "return=representation");
  const rpc = (user, name, body) => call(user, "POST", `rpc/${name}`, body);
  const add = async (user, table, body) => {
    const r = await call(user, "POST", `${table}?select=id`, body, "return=representation");
    if (!ok(r)) throw new Error(`Setup insert into ${table} failed: ${r.text}`);
    return r.json[0].id;
  };
  const must = async (promise) => {
    const r = await promise;
    if (!ok(r)) throw new Error(`Setup request failed: ${r.text}`);
    return r.json;
  };
  const owner = users.a_owner;
  const employee = users.a_employee;

  // ---- Setup -------------------------------------------------------------
  dbScript(`
    INSERT INTO public.company_member_permissions
      (company_id, user_id, module, can_read, can_write, can_delete)
    VALUES
      (${q(A)}, ${q(employee.id)}, 'orders', true, true, true),
      (${q(A)}, ${q(employee.id)}, 'inventory', true, true, false),
      (${q(A)}, ${q(employee.id)}, 'analytics', true, false, false),
      (${q(A)}, ${q(employee.id)}, 'integrations', true, true, false);
    UPDATE public.company_members SET access_scope = 'company_wide'
    WHERE company_id = ${q(A)}
      AND user_id IN (${q(users.a_manager2.id)}, ${q(users.a_concurrent_employee.id)});
  `);

  const product = await add(owner, "products", { company_id: A, name: `${runId} Tee` });
  const newVariant = (suffix) => add(owner, "product_variants", {
    company_id: A, product_id: product, sku: `${runId}-${suffix}`, title: suffix,
    cost_price: 4, selling_price: 10,
  });
  const stock = (variant, location, delta, type = "initial") =>
    rpc(owner, "adjust_inventory_stock", {
      p_company_id: A, p_variant_id: variant, p_location_id: location,
      p_delta: delta, p_movement_type: type,
    });
  const order = (user, variant, quantity, location, extra = {}) =>
    rpc(user, "create_order_with_items", {
      p_company_id: A, p_location_id: location,
      p_items: [{ variant_id: variant, quantity }], ...extra,
    });
  const balance = (variant, location = null) => {
    const row = dbQuery(`
      SELECT on_hand, reserved FROM public.inventory_balances
      WHERE company_id = ${q(A)} AND variant_id = ${q(variant)}
        AND location_id IS NOT DISTINCT FROM ${q(location)}${location ? "::uuid" : ""};
    `)[0] || {};
    return `${row.on_hand}/${row.reserved}`;
  };

  const main = await newVariant("main");
  for (const location of [null, a1, a2]) await must(stock(main, location, 100));
  const orderA1 = await must(order(owner, main, 1, a1));
  const orderA2 = await must(order(owner, main, 1, a2));
  const orderNone = await must(order(owner, main, 1, null));
  for (const id of [orderA1, orderA2, orderNone]) {
    await add(owner, "shipments", { company_id: A, order_id: id, courier_name: "Test" });
    await add(owner, "payments", { company_id: A, order_id: id, amount: 1, payment_method: "cash" });
  }
  const channelB = await add(users.b_owner, "sales_channels", { company_id: B, name: "B", channel_type: "manual" });
  const categoryB = await add(users.b_owner, "categories", { company_id: B, name: "B", slug: "b" });
  const productB = await add(users.b_owner, "products", { company_id: B, name: "B" });
  const variantB = await add(users.b_owner, "product_variants", { company_id: B, product_id: productB, sku: "B", title: "B" });
  const customerB = await add(users.b_owner, "customers", { company_id: B, full_name: "B" });
  const orderB = await must(rpc(users.b_owner, "create_order_with_items", {
    p_company_id: B, p_items: [{ variant_id: variantB, quantity: 1 }],
  }));

  // ---- Location scope ----------------------------------------------------
  for (const table of ["orders", "order_items", "shipments", "payments"]) {
    const column = table === "orders" ? "id" : "order_id";
    const mine = await get(employee, `${table}?${column}=eq.${orderA1}&select=id`);
    check("Location scope", `Scoped employee reads ${table} at assigned location`, count(mine) === 1, mine);
    for (const [label, id] of [["another location", orderA2], ["no location", orderNone]]) {
      const other = await get(employee, `${table}?${column}=eq.${id}&select=id`);
      check("Location scope", `Scoped employee cannot read ${table} with ${label}`, count(other) === 0, other);
    }
  }
  for (const [table, body] of [
    ["shipments", { courier_name: "X" }],
    ["payments", { amount: 1, payment_method: "cash" }],
  ]) {
    const allowed = await call(employee, "POST", table, { company_id: A, order_id: orderA1, ...body });
    check("Location scope", `Scoped employee adds ${table} at assigned location`, ok(allowed), allowed);
    const blocked = await call(employee, "POST", table, { company_id: A, order_id: orderA2, ...body });
    check("Location scope", `Scoped employee cannot add ${table} at another location`, denied(blocked), blocked);
  }
  const foreignShipment = await patch(employee, `shipments?order_id=eq.${orderA2}&select=id`, { status: "delivered" });
  check("Location scope", "Scoped employee cannot update shipments at another location", count(foreignShipment) === 0, foreignShipment);
  const balances = await get(employee, `inventory_balances?company_id=eq.${A}&select=location_id`);
  check("Location scope", "Scoped employee sees stock only at assigned location",
    count(balances) === 1 && balances.json[0].location_id === a1, balances);
  for (const [label, location] of [["another location", a2], ["no location", null]]) {
    const r = await order(employee, main, 1, location);
    check("Location scope", `Scoped employee cannot create an order with ${label}`, denied(r), r);
    const s = await rpc(employee, "adjust_inventory_stock", {
      p_company_id: A, p_variant_id: main, p_location_id: location, p_delta: 1,
    });
    check("Location scope", `Scoped employee cannot adjust stock with ${label}`, denied(s), s);
  }
  await must(patch(owner, `locations?id=eq.${a1}&select=id`, { is_active: false }));
  for (const table of ["orders", "order_items"]) {
    const r = await get(employee, `${table}?company_id=eq.${A}&select=id`);
    check("Location scope", `Deactivated location hides ${table} from its employee`, count(r) === 0, r);
  }
  const inactiveOrder = await order(employee, main, 1, a1);
  check("Location scope", "Deactivated location blocks new orders by its employee", denied(inactiveOrder), inactiveOrder);
  await must(patch(owner, `locations?id=eq.${a1}&select=id`, { is_active: true }));

  // ---- Company-wide managers and located projects --------------------------
  const wideProject = await must(rpc(users.a_manager2, "create_project_with_membership", {
    p_company_id: A, p_name: `${runId} wide`, p_status: "active", p_priority: "normal", p_location_id: a2,
  }));
  const wideRead = await get(users.a_manager2, `projects?id=eq.${wideProject}&select=id`);
  check("Projects", "Company-wide manager reads the located project they created", count(wideRead) === 1, wideRead);
  const wideEdit = await patch(users.a_manager2, `projects?id=eq.${wideProject}&select=id`, { progress: 10 });
  check("Projects", "Company-wide manager edits the located project they created", count(wideEdit) === 1, wideEdit);
  const wideOther = await get(users.a_manager2, `projects?id=eq.${state.project.aLocated}&select=id`);
  check("Projects", "Company-wide manager still needs project membership", count(wideOther) === 0, wideOther);
  const wideAssign = await call(users.a_manager2, "POST", "project_members", {
    company_id: A, project_id: wideProject, user_id: users.a_concurrent_employee.id,
  });
  check("Projects", "Company-wide manager assigns a company-wide employee", ok(wideAssign), wideAssign);
  const scopedAssign = await call(users.a_manager2, "POST", "project_members", {
    company_id: A, project_id: wideProject, user_id: employee.id,
  });
  check("Projects", "Scoped employee without the location still cannot be assigned", denied(scopedAssign), scopedAssign);

  // ---- Tenant isolation ----------------------------------------------------
  const tenantTables = dbQuery(`
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'company_id' ORDER BY 1;
  `).map((row) => row.table_name);
  const outsiders = [["Company B owner", users.b_owner], ["Suspended member", users.a_suspended], ["Pending member", users.a_pending]];
  for (const [label, user] of outsiders) {
    const reads = await Promise.all(tenantTables.map((t) => get(user, `${t}?company_id=eq.${A}&select=company_id`)));
    // Inactive members may see their own membership row (its status), nothing else.
    const ownRow = user === users.b_owner ? 0 : 1;
    reads.forEach((r, i) => check("Tenant isolation", `${label} reads no company data from ${tenantTables[i]}`,
      count(r) === (tenantTables[i] === "company_members" ? ownRow : 0), r));
    const calls = {
      adjust_inventory_stock: { p_company_id: A, p_variant_id: main, p_delta: 1 },
      create_order_with_items: { p_company_id: A, p_items: [{ quantity: 1, unit_price: 1 }] },
      import_external_orders: { p_company_id: A, p_connection_id: main, p_rows: [] },
      get_company_bi_summary: { p_company_id: A },
      get_bi_channel_performance: { p_company_id: A },
      get_bi_product_performance: { p_company_id: A },
      get_company_settings: { p_company_id: A },
      create_project_with_membership: { p_company_id: A, p_name: "x", p_status: "x", p_priority: "x" },
      transfer_company_ownership: { p_company_id: A, p_new_owner_user_id: employee.id },
    };
    for (const [name, body] of Object.entries(calls)) {
      const r = await rpc(user, name, body);
      check("Tenant isolation", `${label} is refused by ${name}`, denied(r) && code(r) === "42501", r);
    }
  }
  for (const table of ["profiles", "companies", ...tenantTables]) {
    const response = await fetch(`${status.API_URL}/rest/v1/${table}?select=*&limit=1`, { headers: { apikey: key } });
    check("Tenant isolation", `Signed-out visitor cannot read ${table}`, [401, 403].includes(response.status), response.status);
  }
  const crossCompany = [
    ["product in another company's category", "products", { name: "x", category_id: categoryB }],
    ["variant of another company's product", "product_variants", { product_id: productB, sku: "x", title: "x" }],
    ["channel at another company's location", "sales_channels", { name: "x", channel_type: "manual", default_location_id: b1 }],
    ["expense on another company's channel", "expenses", { category: "x", amount: 1, sales_channel_id: channelB }],
    ["expense at another company's location", "expenses", { category: "x", amount: 1, location_id: b1 }],
    ["shipment for another company's order", "shipments", { order_id: orderB, courier_name: "x" }],
    ["payment for another company's order", "payments", { order_id: orderB, amount: 1, payment_method: "cash" }],
    ["integration on another company's channel", "integration_connections", { provider_key: "x", display_name: "x", category: "csv", sales_channel_id: channelB }],
    ["permission for another company's member", "company_member_permissions", { user_id: users.b_member.id, module: "orders", can_read: true }],
  ];
  for (const [label, table, body] of crossCompany) {
    const r = await call(owner, "POST", table, { company_id: A, ...body });
    check("Tenant isolation", `Rejects a ${label}`, denied(r), r);
  }
  for (const [label, body] of [
    ["customer", { p_customer_id: customerB }],
    ["channel", { p_sales_channel_id: channelB }],
    ["location", { p_location_id: b1 }],
    ["variant", { p_items: [{ variant_id: variantB, quantity: 1 }] }],
  ]) {
    const r = await rpc(owner, "create_order_with_items", {
      p_company_id: A, p_items: [{ quantity: 1, unit_price: 1, item_title: "x" }], ...body,
    });
    check("Tenant isolation", `Order cannot use another company's ${label}`, denied(r), r);
  }

  // ---- Roles ---------------------------------------------------------------
  for (const [label, user, method, route, body] of [
    ["Employee cannot promote themselves", employee, "PATCH", `company_members?company_id=eq.${A}&user_id=eq.${employee.id}`, { role: "owner" }],
    ["Employee cannot widen their own scope", employee, "PATCH", `company_members?company_id=eq.${A}&user_id=eq.${employee.id}`, { access_scope: "company_wide" }],
    ["Outsider cannot join a company", users.b_owner, "POST", "company_members", { company_id: A, user_id: users.b_owner.id, role: "owner", status: "active" }],
    ["Employee cannot raise their own permissions", employee, "PATCH", `company_member_permissions?company_id=eq.${A}&user_id=eq.${employee.id}&select=id`, { can_approve: true }],
  ]) {
    const r = await call(user, method, route, body, "return=representation");
    check("Roles", label, denied(r) || count(r) === 0, r);
  }

  // ---- Module permission matrix ----------------------------------------------
  const subject = users.a_concurrent_employee;
  const modules = {
    sales: ["sales_channels", () => ({ name: "m", channel_type: "manual" })],
    inventory: ["categories", () => ({ name: "m", slug: `m-${Math.random().toString(36).slice(2)}` })],
    customers: ["customers", () => ({ full_name: "m" })],
    finance: ["expenses", () => ({ category: "m", amount: 1 })],
    integrations: ["integration_connections", () => ({ provider_key: "m", display_name: "m", category: "csv" })],
    orders: ["orders", null],
  };
  const createIn = (user, table, make) => (make
    ? call(user, "POST", table, { company_id: A, ...make() })
    : rpc(user, "create_order_with_items", { p_company_id: A, p_items: [{ quantity: 1, unit_price: 1, item_title: "m" }] }));
  // One module at a time: some tables accept more than one module's permission
  // (orders write may also create customers), so grants must not overlap.
  dbScript(`DELETE FROM public.company_member_permissions WHERE company_id = ${q(A)} AND user_id = ${q(subject.id)};`);
  for (const [module, [table, make]] of Object.entries(modules)) {
    const target = `company_member_permissions?company_id=eq.${A}&user_id=eq.${subject.id}&module=eq.${module}`;
    for (const grant of [null, "read", "write", "delete", "approve"]) {
      if (grant === "read") {
        await must(call(owner, "POST", "company_member_permissions", { company_id: A, user_id: subject.id, module, can_read: true }));
      } else if (grant) {
        await must(call(owner, "PATCH", target, {
          can_write: grant === "write", can_delete: grant === "delete", can_approve: grant === "approve",
        }));
      }
      const label = grant ? `${module} read${grant === "read" ? "" : `+${grant}`}` : `no ${module} permission`;
      const row = make
        ? await add(owner, table, { company_id: A, ...make() })
        : await must(createIn(owner, table, null));
      const read = await get(subject, `${table}?id=eq.${row}&select=id`);
      check("Permission matrix", `${label}: read ${grant ? "allowed" : "denied"}`, count(read) === (grant ? 1 : 0), read);
      const write = await createIn(subject, table, make);
      check("Permission matrix", `${label}: write ${grant === "write" ? "allowed" : "denied"}`,
        grant === "write" ? ok(write) : denied(write), write);
      await call(subject, "DELETE", `${table}?id=eq.${row}`);
      const left = await get(owner, `${table}?id=eq.${row}&select=id`);
      check("Permission matrix", `${label}: delete ${grant === "delete" ? "allowed" : "denied"}`,
        count(left) === (grant === "delete" ? 0 : 1), left);
    }
    await must(call(owner, "DELETE", target));
  }

  // ---- Data provenance -------------------------------------------------------
  dbScript(`
    INSERT INTO public.customers (company_id, full_name, data_origin, external_id) VALUES (${q(A)}, 'Imported', 'imported', 'p1');
    INSERT INTO public.expenses (company_id, category, amount, data_origin, external_id) VALUES (${q(A)}, 'Imported', 1, 'imported', 'p1');
    INSERT INTO public.orders (company_id, order_number, data_origin, external_id) VALUES (${q(A)}, 'P1', 'imported', 'p1');
  `);
  for (const [table, body] of [["customers", { full_name: "x" }], ["expenses", { amount: 2 }], ["orders", { notes: "x" }]]) {
    const edit = await patch(owner, `${table}?company_id=eq.${A}&external_id=eq.p1&select=id`, body);
    check("Provenance", `Imported ${table} cannot be edited`, denied(edit), edit);
    const remove = await call(owner, "DELETE", `${table}?company_id=eq.${A}&external_id=eq.p1`);
    check("Provenance", `Imported ${table} cannot be deleted`, denied(remove), remove);
  }
  const forged = await call(owner, "POST", "customers", { company_id: A, full_name: "x", data_origin: "imported" });
  check("Provenance", "Users cannot label their own record as imported", denied(forged), forged);
  const nativeEdit = await patch(owner, `products?id=eq.${product}&select=id`, { description: "edited" });
  check("Provenance", "Native record can be edited by an authorized user", count(nativeEdit) === 1, nativeEdit);

  // ---- Orders and stock --------------------------------------------------------
  const setStatus = (id, value) => patch(owner, `orders?id=eq.${id}&select=id`, { status: value });
  const life = await newVariant("life");
  await must(stock(life, null, 10));

  const cancelled = await must(order(owner, life, 3, null));
  check("Stock", "New order reserves stock", balance(life) === "10/3", balance(life));
  const belowReserved = await stock(life, null, -8, "adjustment");
  check("Stock", "Stock cannot be adjusted below the reserved quantity", denied(belowReserved) && balance(life) === "10/3", belowReserved);
  await setStatus(cancelled, "cancelled");
  check("Stock", "Cancelling releases the reservation", balance(life) === "10/0", balance(life));
  await setStatus(cancelled, "cancelled");
  check("Stock", "Cancelling twice releases once", balance(life) === "10/0", balance(life));
  const reopened = await setStatus(cancelled, "confirmed");
  check("Stock", "A cancelled order cannot be reopened", denied(reopened), reopened);

  const shipped = await must(order(owner, life, 2, null));
  await setStatus(shipped, "shipped");
  check("Stock", "Shipping deducts stock and clears the reservation", balance(life) === "8/0", balance(life));
  await setStatus(shipped, "delivered");
  check("Stock", "Delivering after shipping does not deduct again", balance(life) === "8/0", balance(life));
  const lateCancel = await setStatus(shipped, "cancelled");
  check("Stock", "A delivered order cannot be cancelled", denied(lateCancel), lateCancel);
  const deleteShipped = await call(owner, "DELETE", `orders?id=eq.${shipped}`);
  check("Stock", "A delivered order cannot be deleted", denied(deleteShipped), deleteShipped);
  const returned = await setStatus(shipped, "returned");
  check("Stock", "A delivered order can be returned without automatic restocking",
    count(returned) === 1 && balance(life) === "8/0", balance(life));

  const direct = await must(order(owner, life, 1, null));
  await setStatus(direct, "delivered");
  check("Stock", "Delivering directly deducts stock once", balance(life) === "7/0", balance(life));
  const removed = await must(order(owner, life, 2, null));
  await call(owner, "DELETE", `orders?id=eq.${removed}`);
  check("Stock", "Deleting an open order releases its reservation", balance(life) === "7/0", balance(life));

  const scarce = await newVariant("scarce");
  await must(stock(scarce, null, 1));
  const before = dbQuery(`SELECT count(*) AS n FROM public.orders WHERE company_id = ${q(A)};`)[0].n;
  const partial = await rpc(owner, "create_order_with_items", {
    p_company_id: A, p_items: [{ variant_id: life, quantity: 1 }, { variant_id: scarce, quantity: 2 }],
  });
  const after = dbQuery(`SELECT count(*) AS n FROM public.orders WHERE company_id = ${q(A)};`)[0].n;
  check("Stock", "A failed order leaves no order and no reservation",
    denied(partial) && Number(before) === Number(after) && balance(life) === "7/0" && balance(scarce) === "1/0", partial);

  const forgedMove = await stock(life, null, 5, "reservation");
  check("Stock", "Users cannot post reservation movements by hand", denied(forgedMove), forgedMove);
  const ledger = dbQuery(`
    SELECT b.on_hand, b.reserved,
      COALESCE(sum(m.quantity_delta) FILTER (WHERE m.movement_type NOT IN ('reservation','release')), 0) AS moved,
      COALESCE(-sum(m.quantity_delta) FILTER (WHERE m.movement_type IN ('reservation','release')), 0) AS held
    FROM public.inventory_balances b
    JOIN public.inventory_movements m ON m.company_id = b.company_id AND m.variant_id = b.variant_id
      AND m.location_id IS NOT DISTINCT FROM b.location_id
    WHERE b.company_id = ${q(A)} GROUP BY b.id;
  `);
  check("Stock", "Every balance equals the sum of its movements",
    ledger.length >= 4 && ledger.every((r) => Number(r.on_hand) === Number(r.moved) && Number(r.reserved) === Number(r.held)),
    JSON.stringify(ledger));

  const discounted = await must(order(owner, life, 2, null, { p_delivery_charge: 5 }));
  await patch(owner, `orders?id=eq.${discounted}&select=id`, { discount_amount: 3 });
  const total = await get(owner, `orders?id=eq.${discounted}&select=total_amount`);
  check("Stock", "Changing the discount recalculates the order total", Number(total.json[0].total_amount) === 22, total);

  for (const [label, route] of [
    ["an order with payments", `orders?id=eq.${orderNone}`],
    ["a product with stock history", `products?id=eq.${product}`],
    ["a variant with stock history", `product_variants?id=eq.${main}`],
    ["a location with stock history", `locations?id=eq.${a2}`],
  ]) {
    const r = await call(owner, "DELETE", route);
    check("History", `Cannot delete ${label}`, denied(r), r);
  }

  // ---- Imports -------------------------------------------------------------------
  const connect = (name) => add(owner, "integration_connections", {
    company_id: A, provider_key: "csv_orders", display_name: name, category: "csv", status: "active",
  });
  const importRows = (user, connection, rows, company = A) => rpc(user, "import_external_orders", {
    p_company_id: company, p_connection_id: connection, p_rows: rows,
  });
  const first = await connect("first");
  const second = await connect("second");
  const row = (id, extra = {}) => ({ external_id: id, order_number: `${id}-N`, total_amount: "50", ...extra });

  const mixed = await importRows(owner, first, [
    row("i1"), row("i2", { status: "nonsense" }), row("i3", { total_amount: "abc" }),
    row("i4", { total_amount: "-5" }), row("i5", { currency: "dollars" }), row("i6", { total_amount: "NaN" }), row("i7"),
  ]);
  check("Imports", "Bad rows fail alone and good rows are kept",
    ok(mixed) && mixed.json.imported === 2 && mixed.json.failed === 5, mixed);
  const runs = await get(owner, `integration_sync_runs?connection_id=eq.${first}&select=status,records_failed,error_summary`);
  check("Imports", "A partly failed import is recorded with its reasons",
    count(runs) === 1 && runs.json[0].status === "partial" && Boolean(runs.json[0].error_summary), runs);
  const imported = await get(owner, `orders?company_id=eq.${A}&external_id=eq.i1&select=status,payment_status`);
  check("Imports", "Missing status is not assumed delivered and paid",
    count(imported) === 1 && imported.json[0].status === "pending" && imported.json[0].payment_status === "unpaid", imported);
  const replay = await importRows(owner, first, [row("i1"), row("i7")]);
  check("Imports", "Importing the same rows again adds nothing",
    ok(replay) && replay.json.imported === 0 && replay.json.skipped === 2, replay);
  const sameId = await importRows(owner, second, [row("i1", { order_number: "second-1" })]);
  check("Imports", "The same external ID from another source is a separate order", ok(sameId) && sameId.json.imported === 1, sameId);
  const connectionB = await add(users.b_owner, "integration_connections", {
    company_id: B, provider_key: "csv_orders", display_name: "b", category: "csv", status: "active",
  });
  const tenantB = await importRows(users.b_owner, connectionB, [row("i1")], B);
  check("Imports", "The same external ID in another company is a separate order", ok(tenantB) && tenantB.json.imported === 1, tenantB);
  const borrowed = await importRows(owner, connectionB, [row("i9")]);
  check("Imports", "Another company's connection cannot be used", denied(borrowed), borrowed);
  const collision = await importRows(owner, first, [row("i8", { order_number: "second-1" })]);
  const conflicts = await get(owner, `sync_conflicts?company_id=eq.${A}&select=id`);
  check("Imports", "An order number collision is stored as a conflict",
    ok(collision) && collision.json.imported === 0 && count(conflicts) === 1, conflicts);
  await patch(owner, `sync_conflicts?company_id=eq.${A}&select=id`, { resolved: true, resolved_by: employee.id });
  const resolver = await get(owner, `sync_conflicts?company_id=eq.${A}&select=resolved_by`);
  check("Imports", "Conflict resolution records the real user", resolver.json[0].resolved_by === owner.id, resolver);
  const scopedImport = await importRows(employee, first, [row("i10")]);
  check("Imports", "Scoped employee cannot import company-wide orders", denied(scopedImport), scopedImport);
  await patch(owner, `integration_connections?id=eq.${second}&select=id`, { status: "paused" });
  const pausedImport = await importRows(owner, second, [row("i11")]);
  check("Imports", "A paused connection cannot import", denied(pausedImport), pausedImport);
  const deleteConnection = await call(owner, "DELETE", `integration_connections?id=eq.${first}`);
  check("Imports", "A connection with imported orders cannot be deleted", denied(deleteConnection), deleteConnection);
  for (const suffix of ["select=vault_secret_id", "select=id&vault_secret_id=is.null", "select=id&order=vault_secret_id"]) {
    const r = await get(owner, `integration_connections?${suffix}`);
    check("Imports", `Credential reference is unreadable (${suffix.split("&").pop()})`, denied(r), r);
  }
  const forgedEvent = await call(owner, "POST", "integration_webhook_events", {
    company_id: A, connection_id: first, external_event_id: "e1", event_type: "x",
  });
  check("Imports", "Users cannot insert webhook events", denied(forgedEvent), forgedEvent);

  // ---- Reporting -------------------------------------------------------------------
  const scopedOrders = dbQuery(`
    SELECT count(*) AS n FROM public.orders
    WHERE company_id = ${q(A)} AND location_id = ${q(a1)} AND status <> 'cancelled';
  `)[0].n;
  const scopedSummary = await rpc(employee, "get_company_bi_summary", { p_company_id: A });
  check("Reporting", "Scoped analytics counts only the assigned location",
    ok(scopedSummary) && Number(scopedSummary.json[0].total_orders) === Number(scopedOrders), scopedSummary);
  const view = dbQuery(`
    SELECT has_table_privilege('authenticated', 'astro_private.mv_daily_company_sales', 'SELECT') AS a,
           has_table_privilege('anon', 'astro_private.mv_daily_company_sales', 'SELECT') AS b;
  `)[0];
  check("Reporting", "Materialized sales view is not readable by app users", !view.a && !view.b, JSON.stringify(view));

  // ---- Schema rules -----------------------------------------------------------------
  const schema = dbQuery(`
    SELECT
      (SELECT count(*) FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p') AND NOT relrowsecurity) AS tables_without_rls,
      (SELECT count(*) FROM information_schema.table_privileges WHERE table_schema IN ('public','astro_private') AND grantee IN ('anon','PUBLIC')) AS anon_table_grants,
      (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('public'::regnamespace,'astro_private'::regnamespace) AND has_function_privilege('anon', oid, 'EXECUTE')) AS anon_functions,
      (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('public'::regnamespace,'astro_private'::regnamespace)
        AND (proowner <> 'postgres'::regrole OR proconfig IS NULL OR NOT 'search_path=pg_catalog' = ANY (proconfig))) AS unsafe_functions,
      (SELECT count(*) FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND NOT convalidated) AS unvalidated_constraints,
      (SELECT count(*) FROM pg_constraint c WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
        AND c.confrelid <> 'public.profiles'::regclass
        AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid
          AND (i.indpred IS NULL OR pg_get_expr(i.indpred, i.indrelid) IN (
            SELECT '(' || a.attname || ' IS NOT NULL)' FROM pg_attribute a
            WHERE a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)))
          AND (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey)) AS unindexed_foreign_keys;
  `)[0];
  for (const [name, value] of Object.entries(schema)) {
    check("Schema", `${name} is zero`, Number(value) === 0, value);
  }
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
  fs.writeFileSync(path.join(__dirname, "integrity-test-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(__dirname, "integrity-test-report.md"), [
    "# ASTRO commerce integrity test report", "",
    `- Generated: ${report.generatedAt}`,
    `- Results: ${pass} PASS, ${fail} FAIL`,
    `- Stopped early: ${error || "no"}`,
    `- Cleanup: ${cleanup.success ? "PASS" : "FAIL"}`, "",
    "| Area | Test | Result |", "| --- | --- | --- |",
    ...results.map((r) => `| ${r.area} | ${r.name} | ${r.result} |`), "",
  ].join("\n"));
  console.log(`Integrity suite complete: PASS=${pass} FAIL=${fail}; error=${error || "none"}; cleanup=${cleanup.success}`);
  if (fail || error || !cleanup.success) {
    if (!cleanup.success) console.log(JSON.stringify(cleanup.remaining));
    process.exitCode = 1;
  }
}

main();
