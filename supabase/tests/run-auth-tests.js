// Sign-up, email links, server-side route protection, sessions, password
// recovery and company onboarding, through the running Next.js app and local
// Supabase Auth. Emails are read from the local mail catcher.
//
// Set APP_URL to test an app that is already running against the local stack.
// Otherwise this starts its own development server on port 3100.
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createServerClient } = require("@supabase/ssr");
const { dbQuery, dbScript, getStatus, makePassword, makeRunId } = require("./lib");
const { cleanupFixtures } = require("./cleanup-fixtures");

const APP = process.env.APP_URL || "http://localhost:3100";
const MAIL = "http://127.0.0.1:54324";
const results = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const q = (value) => `'${String(value).replace(/'/g, "''")}'`;

function check(area, name, passed, actual = "") {
  const detail = typeof actual === "string" ? actual : JSON.stringify(actual);
  results.push({ area, name, result: passed ? "PASS" : "FAIL" });
  if (!passed) console.log(`FAIL [${area}] ${name}: ${detail.slice(0, 240)}`);
}

// A browser as far as cookies are concerned. The Supabase client uses the same
// cookie format as the app's browser client.
function newBrowser(status) {
  const jar = new Map();
  const supabase = createServerClient(status.API_URL, status.ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const open = async (url) => {
    const target = new URL(url, APP);
    const response = await fetch(target, {
      redirect: "manual",
      headers: { cookie: [...jar].map(([n, v]) => `${n}=${v}`).join("; ") },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair, ...attributes] = cookie.split(";");
      const name = pair.slice(0, pair.indexOf("="));
      const value = pair.slice(pair.indexOf("=") + 1);
      if (!value || attributes.some((a) => /max-age=0\b/i.test(a))) jar.delete(name);
      else jar.set(name, value);
    }
    const location = response.headers.get("location");
    const to = location ? new URL(location, target) : null;
    return {
      status: response.status,
      href: to && to.href,
      to: to && to.origin === new URL(APP).origin ? to.pathname + to.search : to && to.href,
      text: await response.text(),
    };
  };
  return { jar, supabase, open };
}

async function emailLink(address, alreadySeen = 0) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`)).json();
    if (found.messages.length > alreadySeen) {
      const message = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
      return message.HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g, "&");
    }
    await sleep(250);
  }
  throw new Error("The expected email did not arrive");
}

async function run(status, runId) {
  const email = (name) => `${runId}_${name}@local.test`;
  const slug = (name) => `${runId.replace(/_/g, "-")}-${name}`;
  const redirect = `${APP}/auth/callback`;
  const password = makePassword();
  const signUp = async (browser, name) => {
    const { data, error } = await browser.supabase.auth.signUp({
      email: email(name),
      password,
      options: { data: { full_name: "Test Person" }, emailRedirectTo: redirect },
    });
    if (error) throw new Error(`Sign-up failed: ${error.message}`);
    return data;
  };
  // Supabase verifies the token, then sends the browser back to the app.
  const followLink = async (browser, link) => browser.open((await browser.open(link)).href);

  // ---- Signed out --------------------------------------------------------
  const visitor = newBrowser(status);
  let page = await visitor.open("/");
  check("Route protection", "Signed-out visitor is sent to sign-in", page.status === 307 && page.to === "/login", page);
  check("Route protection", "Signed-out visitor receives no dashboard content", !/Dashboard|Catalog/.test(page.text), page.text);
  page = await visitor.open("/reset-password");
  check("Route protection", "The requested page is remembered", page.to === "/login?next=%2Freset-password", page);
  page = await visitor.open("/login");
  check("Route protection", "Sign-in page opens for everyone", page.status === 200 && page.text.includes("Sign in to ASTRO"), page.status);

  const forged = newBrowser(status);
  const fakeJwt = [{ alg: "HS256", typ: "JWT" }, { sub: "00000000-0000-0000-0000-000000000000", role: "authenticated", exp: 4102444800 }]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".Zm9yZ2Vk";
  forged.jar.set("sb-127-auth-token", `base64-${Buffer.from(JSON.stringify({
    access_token: fakeJwt, refresh_token: "forged", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, user: { id: "x" },
  })).toString("base64url")}`);
  page = await forged.open("/");
  check("Route protection", "A forged session cookie is refused", page.to === "/login", page);

  // ---- Sign-up and email confirmation -------------------------------------
  const owner = newBrowser(status);
  const signedUp = await signUp(owner, "owner");
  check("Sign-up", "No session before the email is confirmed", !signedUp.session);
  let attempt = await newBrowser(status).supabase.auth.signInWithPassword({ email: email("owner"), password });
  check("Sign-up", "Sign-in is refused before confirmation", attempt.error?.code === "email_not_confirmed", attempt.error);
  attempt = await newBrowser(status).supabase.auth.signUp({ email: email("short"), password: "short12" });
  check("Sign-up", "A short password is refused by the server", attempt.error?.code === "weak_password", attempt.error);

  const link = await emailLink(email("owner"));
  const verified = await owner.open(link);
  check("Email confirmation", "The link returns to the app callback", Boolean(verified.to?.startsWith("/auth/callback?code=")), verified.to);
  page = await owner.open(verified.href);
  check("Email confirmation", "The callback signs the user in", page.status === 303 && page.to === "/", page);
  page = await owner.open("/");
  check("Email confirmation", "The dashboard opens after confirmation", page.status === 200, page);
  check("Email confirmation", "A signed-in user skips the sign-in page", (await owner.open("/login")).to === "/");
  page = await newBrowser(status).open(verified.href);
  check("Email confirmation", "The callback link cannot be reused by someone else", page.to === "/login?error=link", page);
  page = await newBrowser(status).open(link);
  page = await newBrowser(status).open(page.href);
  check("Email confirmation", "A used email link shows the sign-in page with a reason", page.to === "/login?error=link", page);

  const outsider = newBrowser(status);
  await signUp(outsider, "outsider");
  const back = new URL((await outsider.open(await emailLink(email("outsider")))).href);
  back.searchParams.set("next", "//evil.example/steal");
  page = await outsider.open(back.href);
  check("Email confirmation", "The callback never redirects to another site", page.status === 303 && page.to === "/", page);

  const resent = newBrowser(status);
  await signUp(resent, "resent");
  await emailLink(email("resent"));
  await sleep(1200); // the local limit is one email per second
  const { error: resendError } = await resent.supabase.auth.resend({
    type: "signup", email: email("resent"), options: { emailRedirectTo: `${APP}/login?confirmed=1` },
  });
  page = await resent.open(await emailLink(email("resent"), 1));
  attempt = await resent.supabase.auth.signInWithPassword({ email: email("resent"), password });
  check("Email confirmation", "A resent link confirms the email, and sign-in then works",
    !resendError && Boolean(page.to?.startsWith("/login?confirmed=1")) && !attempt.error, resendError || attempt.error || page);

  // ---- Profile -------------------------------------------------------------
  const db = owner.supabase;
  const ownerId = signedUp.user.id;
  const outsiderId = (await outsider.supabase.auth.getUser()).data.user.id;
  let r = await db.from("profiles").select("*");
  check("Profile", "Sign-up creates one profile, visible only to its owner", r.data?.length === 1 && r.data[0].id === ownerId, r);
  const details = { full_name: "Test Person", phone: "123", job_title: "Owner", bio: "Bio", department: "Sales", location: "Dhaka", timezone: "Asia/Dhaka", avatar_theme: "ocean" };
  r = await db.from("profiles").update(details).eq("id", ownerId).select("*").single();
  check("Profile", "Every profile field is saved", !r.error && Object.entries(details).every(([k, v]) => r.data[k] === v), r);
  r = await db.from("profiles").update({ full_name: "Hacked" }).eq("id", outsiderId).select("id");
  check("Profile", "Another user's profile cannot be changed", !r.error && r.data.length === 0, r);
  r = await db.from("profiles").update({ id: outsiderId }).eq("id", ownerId);
  check("Profile", "The profile owner cannot be changed", r.error?.code === "42501", r);
  r = await db.from("profiles").update({ bio: "x".repeat(1001) }).eq("id", ownerId);
  check("Profile", "An oversized field is refused", r.error?.code === "23514", r);

  // ---- Onboarding and company switching --------------------------------------
  const createCompany = (client, name) =>
    client.rpc("create_company_with_owner", { p_name: name, p_slug: slug(name), p_settings: { operating_model: "online_only" } });
  const first = await createCompany(db, "first");
  const second = await createCompany(db, "second");
  check("Onboarding", "Two companies can be created", Boolean(first.data && second.data), [first.error, second.error]);
  const workspace = (client) => client.from("company_members")
    .select("*, company:companies(id, name, slug, industry, business_size, country, default_currency, timezone, created_at, updated_at)")
    .eq("status", "active");
  r = await workspace(db);
  check("Onboarding", "The creator is the active, company-wide owner of both",
    r.data?.length === 2 && r.data.every((m) => m.role === "owner" && m.access_scope === "company_wide" && m.company), r);
  r = await createCompany(db, "first");
  check("Onboarding", "A slug that is taken is reported as a duplicate", r.error?.code === "23505", r);
  const stored = dbQuery(`SELECT
    (SELECT count(*) FROM public.companies WHERE created_by = ${q(ownerId)}) AS companies,
    (SELECT count(*) FROM public.company_members WHERE user_id = ${q(ownerId)}) AS members`)[0];
  check("Onboarding", "The failed attempt leaves nothing behind", Number(stored.companies) === 2 && Number(stored.members) === 2, stored);
  r = await newBrowser(status).supabase.rpc("create_company_with_owner", { p_name: "x", p_slug: slug("anon") });
  check("Onboarding", "A signed-out visitor cannot create a company", Boolean(r.error), r);

  const other = outsider.supabase;
  r = await workspace(other);
  check("Company access", "Another user sees no companies", r.data?.length === 0, r);
  r = await other.from("companies").select("id").eq("id", first.data);
  check("Company access", "Another user cannot open the company by its id", r.data?.length === 0, r);
  r = await other.from("company_members").insert({ company_id: first.data, user_id: outsiderId, role: "owner" });
  check("Company access", "Nobody can add themselves to a company", r.error?.code === "42501", r);
  r = await db.from("company_members").update({ role: "admin" }).eq("user_id", ownerId);
  check("Company access", "Roles cannot be edited directly", r.error?.code === "42501", r);
  dbScript(`INSERT INTO public.company_members (company_id, user_id, role, status, access_scope, joined_at)
    VALUES (${q(first.data)}, ${q(outsiderId)}, 'employee', 'suspended', 'company_wide', now());`);
  r = await workspace(other);
  check("Company access", "A suspended membership does not open the company", r.data?.length === 0, r);

  // ---- Sessions --------------------------------------------------------------
  const cookieNames = () => [...owner.jar.keys()].filter((n) => /-auth-token(\.\d+)?$/.test(n)).sort();
  const readSession = () => JSON.parse(Buffer.from(cookieNames().map((n) => owner.jar.get(n)).join("").replace(/^base64-/, ""), "base64url").toString());
  const writeSession = (browser, session) => {
    const name = cookieNames()[0].replace(/\.\d+$/, "");
    [...browser.jar.keys()].filter((n) => n.startsWith(name)).forEach((n) => browser.jar.delete(n));
    const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
    const chunks = value.match(/.{1,3180}/g);
    chunks.forEach((chunk, i) => browser.jar.set(chunks.length === 1 ? name : `${name}.${i}`, chunk));
  };
  const session = readSession();
  const broken = newBrowser(status);
  writeSession(broken, { ...session, expires_at: 1, refresh_token: "not-a-real-token" });
  page = await broken.open("/");
  check("Sessions", "An expired session that cannot be renewed is signed out", page.to === "/login", page);
  check("Sessions", "Its cookies are cleared", ![...broken.jar.keys()].some((n) => /-auth-token/.test(n)), [...broken.jar.keys()]);
  writeSession(owner, { ...session, expires_at: 1 });
  page = await owner.open("/");
  check("Sessions", "An expired session is renewed by the server",
    page.status === 200 && readSession().refresh_token !== session.refresh_token, page.status);
  check("Sessions", "The renewed session keeps working", (await owner.open("/")).status === 200);

  // ---- Password recovery -------------------------------------------------------
  const forgetful = newBrowser(status);
  const seen = 1; // the confirmation email
  const reset = await forgetful.supabase.auth.resetPasswordForEmail(email("owner"), { redirectTo: `${redirect}?next=/reset-password` });
  page = await followLink(forgetful, await emailLink(email("owner"), seen));
  check("Password recovery", "The email link opens the new-password page", !reset.error && page.to === "/reset-password", reset.error || page);
  check("Password recovery", "The new-password page loads", (await forgetful.open("/reset-password")).status === 200);
  const newPassword = makePassword();
  const updated = await forgetful.supabase.auth.updateUser({ password: newPassword });
  attempt = await newBrowser(status).supabase.auth.signInWithPassword({ email: email("owner"), password });
  check("Password recovery", "The old password stops working", !updated.error && attempt.error?.code === "invalid_credentials", updated.error || attempt.error);
  const unknown = await newBrowser(status).supabase.auth.resetPasswordForEmail(email("nobody"), { redirectTo: redirect });
  check("Password recovery", "An unknown address gets the same answer", !unknown.error, unknown.error);

  // ---- Sign out and back in -------------------------------------------------------
  const returning = newBrowser(status);
  attempt = await returning.supabase.auth.signInWithPassword({ email: email("owner"), password: newPassword });
  check("Sign-in", "The new password works", !attempt.error && (await returning.open("/")).status === 200, attempt.error);
  r = await workspace(returning.supabase);
  check("Sign-in", "Both companies are there after signing back in", r.data?.length === 2, r);
  const oldRefreshToken = attempt.data.session?.refresh_token;
  const signedOut = await returning.supabase.auth.signOut();
  check("Sign-out", "The dashboard closes after signing out", !signedOut.error && (await returning.open("/")).to === "/login", signedOut.error);
  const reuse = await newBrowser(status).supabase.auth.refreshSession({ refresh_token: oldRefreshToken });
  check("Sign-out", "The old session cannot be renewed", Boolean(reuse.error), reuse);

  // ---- Browser code -----------------------------------------------------------------
  const html = (await newBrowser(status).open("/login")).text;
  const scripts = [...new Set(html.match(/\/_next\/static\/[^"\\]+\.js[^"\\]*/g) || [])];
  const code = (await Promise.all(scripts.map(async (src) => (await fetch(APP + src.replace(/&amp;/g, "&"))).text()))).join("");
  check("Browser code", "Contains the public key and never the service-role key",
    code.includes(status.ANON_KEY) && !code.includes(status.SERVICE_ROLE_KEY) && !html.includes(status.SERVICE_ROLE_KEY), `${scripts.length} scripts`);
}

async function startApp(status) {
  if (process.env.APP_URL) return null;
  const root = path.resolve(__dirname, "..", "..");
  const app = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "dev", "-p", "3100"], {
    cwd: root,
    stdio: "ignore",
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: status.API_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY, NEXT_TELEMETRY_DISABLED: "1" },
  });
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (app.exitCode !== null) throw new Error("The app could not start on port 3100");
    try {
      if ((await fetch(`${APP}/login`)).ok) return app;
    } catch { /* not listening yet */ }
    await sleep(500);
  }
  app.kill();
  throw new Error("The app did not start in time");
}

async function main() {
  const runId = makeRunId();
  let app = null;
  let cleanup;
  let error = null;
  try {
    const status = getStatus();
    app = await startApp(status);
    await run(status, runId);
  } catch (caught) {
    error = caught.message;
  } finally {
    if (app) app.kill();
    try {
      cleanup = await cleanupFixtures({ runId });
    } catch (caught) {
      cleanup = { success: false, remaining: [caught.message] };
    }
  }
  const pass = results.filter((r) => r.result === "PASS").length;
  const fail = results.length - pass;
  const report = { runId, generatedAt: new Date().toISOString(), totals: { pass, fail }, error, cleanup, results };
  fs.writeFileSync(path.join(__dirname, "auth-test-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(__dirname, "auth-test-report.md"), [
    "# ASTRO sign-in and onboarding test report", "",
    `- Generated: ${report.generatedAt}`,
    `- Results: ${pass} PASS, ${fail} FAIL`,
    `- Stopped early: ${error || "no"}`,
    `- Cleanup: ${cleanup.success ? "PASS" : "FAIL"}`, "",
    "| Area | Test | Result |", "| --- | --- | --- |",
    ...results.map((r) => `| ${r.area} | ${r.name} | ${r.result} |`), "",
  ].join("\n"));
  console.log(`Auth suite complete: PASS=${pass} FAIL=${fail}; error=${error || "none"}; cleanup=${cleanup.success}`);
  if (fail || error || !cleanup.success) process.exitCode = 1;
}

main();
