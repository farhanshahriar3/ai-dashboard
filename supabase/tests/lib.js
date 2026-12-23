const { randomUUID, randomBytes } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..", "..");
// Order: SUPABASE_CLI, then any copy npx has already downloaded, then PATH.
function findCli() {
  if (process.env.SUPABASE_CLI) return process.env.SUPABASE_CLI;
  const npxCache = path.join(process.env.LOCALAPPDATA || "", "npm-cache", "_npx");
  if (process.platform === "win32" && fs.existsSync(npxCache)) {
    for (const entry of fs.readdirSync(npxCache)) {
      const candidate = path.join(
        npxCache, entry, "node_modules", "@supabase", "cli-windows-x64", "bin", "supabase.exe"
      );
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return "supabase";
}

const cli = findCli();

function runCli(args, input) {
  const result = spawnSync(cli, args, {
    cwd: repoRoot,
    encoding: "utf8",
    input,
    maxBuffer: 20 * 1024 * 1024,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`Local Supabase CLI failed: ${result.stderr || result.stdout || "unknown error"}`);
  }

  return result.stdout;
}

function getStatus() {
  const parsed = JSON.parse(runCli(["status", "-o", "json"]));
  if (!String(parsed.DB_URL).startsWith("postgresql://postgres:postgres@127.0.0.1:54322/")) {
    throw new Error("Refusing to run: database target is not 127.0.0.1:54322");
  }
  if (!String(parsed.API_URL).startsWith("http://127.0.0.1:54321")) {
    throw new Error("Refusing to run: API target is not 127.0.0.1:54321");
  }
  return parsed;
}

function dbQuery(sql) {
  const stdout = runCli([
    "db",
    "query",
    "--read-only",
    "--workdir",
    path.join(repoRoot, "supabase"),
    "-o",
    "json",
    sql,
  ]);
  const parsed = JSON.parse(stdout);
  return parsed.rows || [];
}

function dbAdmin(sql) {
  const stdout = runCli([
    "db",
    "query",
    "--workdir",
    path.join(repoRoot, "supabase"),
    "-o",
    "json",
    sql,
  ]);
  try {
    const parsed = JSON.parse(stdout);
    return parsed.rows || [];
  } catch {
    return [];
  }
}

// Several statements in one transaction, for setup and cleanup that the
// single-statement CLI query cannot run.
function dbScript(sql) {
  getStatus();
  const result = spawnSync("docker", [
    "exec", "-i", "supabase_db_ai_dashboard",
    "psql", "-X", "-q", "-1", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres",
  ], { encoding: "utf8", input: sql });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Local psql failed: ${result.stderr}`);
}

function makeRunId() {
  return `astro_rls_test_${randomUUID().replace(/-/g, "")}`;
}

function makePassword() {
  return `Astro${randomBytes(18).toString("hex")}!`;
}

async function authRequest(status, method, route, apiKey, token, body) {
  const headers = {
    apikey: apiKey,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${status.API_URL}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }
  return { status: response.status, json, text };
}

async function createAuthUser(status, apiKey, email, password) {
  const result = await authRequest(
    status,
    "POST",
    // Sign-up now needs a confirmed email, so create confirmed users directly.
    "/auth/v1/admin/users",
    status.SERVICE_ROLE_KEY,
    status.SERVICE_ROLE_KEY,
    { email, password, email_confirm: true }
  );
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Could not create isolated local Auth user (${result.status})`);
  }
  const userId = result.json && result.json.id;
  if (!userId) {
    throw new Error("Local Auth signup did not return a user id");
  }

  const signIn = await authRequest(
    status,
    "POST",
    "/auth/v1/token?grant_type=password",
    apiKey,
    null,
    { email, password }
  );
  if (signIn.status < 200 || signIn.status >= 300 || !signIn.json || !signIn.json.access_token) {
    throw new Error(`Could not obtain isolated local Auth token (${signIn.status})`);
  }

  return { id: userId, email, password, token: signIn.json.access_token };
}

async function restRequest(status, apiKey, token, method, route, body, prefer) {
  const headers = {
    apikey: apiKey,
    Authorization: `Bearer ${token}`,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (prefer) {
    headers.Prefer = prefer;
  }

  const normalizedRoute = route.startsWith("/rest/v1")
    ? route.slice("/rest/v1".length)
    : route;
  const response = await fetch(`${status.REST_URL}${normalizedRoute}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }
  return { status: response.status, json, text };
}

module.exports = {
  authRequest,
  createAuthUser,
  dbAdmin,
  dbQuery,
  dbScript,
  getStatus,
  makePassword,
  makeRunId,
  restRequest,
  repoRoot,
};
