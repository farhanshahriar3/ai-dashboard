# ASTRO local Supabase security tests

Run the complete suite against the local stack only:

```powershell
node supabase/tests/run-security-tests.js
```

Run overlapping-session lock-order and authorization tests separately:

```powershell
node supabase/tests/run-concurrency-tests.js
```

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
