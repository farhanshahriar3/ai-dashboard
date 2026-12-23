# ASTRO local Supabase security tests

Run the complete suite against the local stack only:

```powershell
node supabase/tests/run-security-tests.js
```

Run overlapping-session lock-order and authorization tests separately:

```powershell
node supabase/tests/run-concurrency-tests.js
```

Check business rules (location scope, module permissions, tenant isolation,
stock and order lifecycle, history protection, imports, reporting, schema):

```powershell
node supabase/tests/run-integrity-tests.js
```

Check overlapping stock, order and import operations:

```powershell
node supabase/tests/run-commerce-concurrency-tests.js
```

Check sign-up, email links, password recovery, sessions, server-side route
protection and company onboarding. This starts the app on port 3100 against the
local stack, or uses a running one if `APP_URL` is set:

```powershell
node supabase/tests/run-auth-tests.js
node supabase/tests/run-workspace-tests.js
node supabase/tests/run-team-tests.js
```

The seven suites use separate fixtures and can run at the same time. Each writes
its own `*-test-report.md` and `*-test-report.json`. Set `SUPABASE_CLI` to the CLI
path if it is not found automatically.

Passing concurrency scenarios covers only the interleavings listed in the reports.

The concurrency runner uses dedicated local `psql` sessions to hold and release
fixture row locks while authenticated PostgREST operations are in flight. It
confirms a lock wait before accepting a scenario as concurrent, then verifies
the committed database state and cleans up its own fixtures.
It writes the per-scenario results to `concurrency-test-report.md` and
`concurrency-test-report.json` without including access tokens or API keys.

The runner refuses to execute unless the Supabase status response reports database
`127.0.0.1:54322` and REST API `127.0.0.1:54321`. It creates users through local
Supabase Auth, obtains real access tokens, sends authenticated requests through
local PostgREST, and uses administrative SQL only for isolated fixture setup,
state verification, and cleanup.

The runner:

- Uses a unique `astro_rls_test_<uuid>` prefix for every run.
- Cleans up in a `finally` block even if setup or assertions fail.
- Deletes only matching test companies, projects, locations, memberships, and Auth
  users.
- Writes `security-test-report.md` and `security-test-report.json` in this folder.
- Never writes access tokens or secret keys to the report.
