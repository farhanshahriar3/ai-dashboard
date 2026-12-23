# ASTRO Local Security Test Report

Run identifier: `astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd`

## Static Inspection

- PASS — Local database target: 127.0.0.1:54322
- PASS — Every migration file is applied, in order, with no extras: 22 applied, 22 files
- PASS — RLS enabled on twenty-five tables: categories:true, companies:true, company_member_permissions:true, company_members:true, customers:true, expenses:true, integration_audit_logs:true, integration_connections:true, integration_sync_runs:true, integration_webhook_events:true, inventory_balances:true, inventory_movements:true, location_members:true, locations:true, order_items:true, orders:true, payments:true, product_variants:true, products:true, profiles:true, project_members:true, projects:true, sales_channels:true, shipments:true, sync_conflicts:true
- PASS — authenticated and service_role role attributes: anon:bypassrls=false, authenticated:bypassrls=false, postgres:bypassrls=true, service_role:bypassrls=true
- PASS — Local Auth database reachable: 4 pre-run auth.users rows

## Test Results

### PASS — Owner reads own profile

- Stage: Stage 1
- Expected: Own row
- Actual: HTTP 200
- Detail: [{"id":"cb489b65-5732-4f7c-b829-82c67952cf3d","full_name":null}]

### PASS — Owner cannot read another profile

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Owner cannot update another profile

- Stage: Stage 1
- Expected: 0 rows / denial
- Actual: HTTP 200
- Detail: []

### PASS — Active member reads own company

- Stage: Stage 1
- Expected: Own company row
- Actual: HTTP 200
- Detail: [{"id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Company A"}]

### PASS — a_suspended cannot read company

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — a_pending cannot read company

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Company A owner cannot read Company B

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — a_owner company settings update

- Stage: Stage 1
- Expected: Success
- Actual: HTTP 204
- Detail: none

### PASS — a_admin company settings update

- Stage: Stage 1
- Expected: 0 rows
- Actual: HTTP 204
- Detail: none

### PASS — a_manager company settings update

- Stage: Stage 1
- Expected: 0 rows
- Actual: HTTP 204
- Detail: none

### PASS — a_accountant company settings update

- Stage: Stage 1
- Expected: 0 rows
- Actual: HTTP 204
- Detail: none

### PASS — a_employee company settings update

- Stage: Stage 1
- Expected: 0 rows
- Actual: HTTP 204
- Detail: none

### PASS — Employee direct company INSERT denied

- Stage: Stage 1
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT, INSERT ON public.companies TO authenticated;","message":"permission denied for table companies"}

### PASS — Employee direct company DELETE denied

- Stage: Stage 1
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT DELETE ON public.companies TO authenticated;","message":"permission denied for table companies"}

### PASS — Denied company DELETE leaves Company A intact

- Stage: Stage 1
- Expected: Count remains 1
- Actual: Administrative count
- Detail: remaining=1

### PASS — a_owner reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A1"},
 {"id":"7823fa7f-c861-4949-82bb-acbb482631a4","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A2"}]

### PASS — a_admin reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A1"},
 {"id":"7823fa7f-c861-4949-82bb-acbb482631a4","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A2"}]

### PASS — a_accountant reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A1"},
 {"id":"7823fa7f-c861-4949-82bb-acbb482631a4","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A2"}]

### PASS — a_manager reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A1"}]

### PASS — a_employee reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A1"}]

### PASS — Company A owner cannot read Company B locations

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Suspended member cannot read locations

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — a_owner reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Located Project"},
 {"id":"f97245ab-53d8-4107-b5db-c158d43d1670","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Unlocated Project"}]

### PASS — a_admin reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Located Project"},
 {"id":"f97245ab-53d8-4107-b5db-c158d43d1670","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Unlocated Project"}]

### PASS — a_accountant reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Located Project"},
 {"id":"f97245ab-53d8-4107-b5db-c158d43d1670","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Unlocated Project"}]

### PASS — a_manager sees only actual project access

- Stage: Stage 1
- Expected: Located project only
- Actual: HTTP 200
- Detail: [{"id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Located Project"}]

### PASS — a_employee sees only actual project access

- Stage: Stage 1
- Expected: Located and unlocated projects
- Actual: HTTP 200
- Detail: [{"id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Located Project"},
 {"id":"f97245ab-53d8-4107-b5db-c158d43d1670","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Unlocated Project"}]

### PASS — Company A employee cannot read Company B projects

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Manager project-member visibility follows policy

- Stage: Stage 1
- Expected: Visible assigned rows
- Actual: HTTP 200
- Detail: [{"project_id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","user_id":"cb489b65-5732-4f7c-b829-82c67952cf3d"},
 {"project_id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","user_id":"e216069e-544e-4e00-b8ec-942b7df96ced"},
 {"project_id":"8bc8f203-bd02-4394-aa3e-5ff3da007092","user_id":"ed56b498-863a-4422-8bf1-d3bf710815cb"}]

### PASS — Admin cannot transfer ownership

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Only an active company owner can transfer ownership"}

### PASS — Owner cannot transfer to a_pending

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 400, code=22023
- Detail: {"code":"22023","details":null,"hint":null,"message":"The new owner must be an active member of this company"}

### PASS — Owner cannot transfer to a_suspended

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 400, code=22023
- Detail: {"code":"22023","details":null,"hint":null,"message":"The new owner must be an active member of this company"}

### PASS — Owner cannot transfer to b_member

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 400, code=22023
- Detail: {"code":"22023","details":null,"hint":null,"message":"The new owner must be an active member of this company"}

### PASS — Owner transfers to active admin

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 204
- Detail: none

### PASS — New owner transfers ownership back

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 204
- Detail: none

### PASS — Employee creates company through RPC

- Stage: Stage 2
- Expected: Authenticated but allowed by RPC design
- Actual: HTTP 200
- Detail: "08341a67-a975-4c02-88d9-cafc65adc972"

### PASS — a_owner creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"30010f3c-c006-4875-b660-51cc35adcacc","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","parent_location_id":null,"name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd a_owner location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"cb489b65-5732-4f7c-b829-82c67952cf3d","created_at":"2026-12-23T19:20:27.494296+00:00","updated_at":"2026-12-23T19:20:27.494296+00:00"}]

### PASS — a_admin creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"36b3c355-a0bd-4984-a10b-ee4f7d056c02","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","parent_location_id":null,"name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd a_admin location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"ff59443c-c08a-4c29-9c6a-4b108fd468b8","created_at":"2026-12-23T19:20:27.901107+00:00","updated_at":"2026-12-23T19:20:27.901107+00:00"}]

### PASS — a_manager cannot create location

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Active owner or admin membership is required"}

### PASS — a_accountant cannot create location

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Active owner or admin membership is required"}

### PASS — a_employee cannot create location

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Active owner or admin membership is required"}

### PASS — Cross-company parent location denied

- Stage: Stage 2
- Expected: Foreign-key denial
- Actual: HTTP 409, code=23503
- Detail: {"code":"23503","details":null,"hint":null,"message":"Parent location must exist in the same company"}

### PASS — Self-parent location denied

- Stage: Stage 2
- Expected: Trigger/check denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"A location cannot be its own parent"}

### PASS — Manager updates permitted field on assigned location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","parent_location_id":null,"name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd manager permitted update","location_type":"retail_store","address":"1 Test Avenue","city":"Test City","country":"US","timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"cb489b65-5732-4f7c-b829-82c67952cf3d","created_at":"2026-12-23T19:20:22.362697+00:00","updated_at":"2026-12-23T19:20:28.319164+00:00"}]

### PASS — Manager cannot change assigned location structure

- Stage: Stage 2
- Expected: Trigger denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Managers may only update assigned location details"}

### PASS — Manager cannot update unassigned location

- Stage: Stage 2
- Expected: 0 rows / RLS denial
- Actual: HTTP 200
- Detail: []

### PASS — a_manager cannot manage location memberships

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"location_members\""}

### PASS — a_accountant cannot manage location memberships

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"location_members\""}

### PASS — a_employee cannot manage location memberships

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"location_members\""}

### PASS — Owner cannot assign a_pending to location

- Stage: Stage 2
- Expected: Trigger denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Location access requires an active company membership"}

### PASS — Owner cannot assign a_suspended to location

- Stage: Stage 2
- Expected: Trigger denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Location access requires an active company membership"}

### PASS — Owner creates project through RPC

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "cd7be95a-5d95-4e09-bd20-b74e692f1f05"

### PASS — Admin creates project through RPC

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "4340a162-d7bb-4128-866d-6f40a284ed9e"

### PASS — Manager creates project at assigned location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "42daa0bb-3728-4285-8f63-e174dc41f1c2"

### PASS — Manager cannot create unlocated project

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Managers may create projects only at assigned locations"}

### PASS — a_accountant cannot create project

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"This company role cannot create projects"}

### PASS — a_employee cannot create project

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"This company role cannot create projects"}

### PASS — Direct project INSERT denied

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.projects TO authenticated;","message":"permission denied for table projects"}

### PASS — a_employee cannot modify project

- Stage: Stage 2
- Expected: 0 rows / denial
- Actual: HTTP 200
- Detail: []

### PASS — a_accountant cannot modify project

- Stage: Stage 2
- Expected: 0 rows / denial
- Actual: HTTP 200
- Detail: []

### PASS — Manager cannot change project location scope

- Stage: Stage 2
- Expected: Trigger denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Managers cannot change project scope or identity"}

### PASS — Manager cannot delete Company B project

- Stage: Stage 2
- Expected: 0 rows / denial
- Actual: HTTP 204
- Detail: none

### PASS — Denied Company B project DELETE leaves row intact

- Stage: Stage 2
- Expected: Count remains 1
- Actual: Administrative count
- Detail: remaining=1

### PASS — Manager cannot delete unassigned project

- Stage: Stage 2
- Expected: 0 rows / denial
- Actual: HTTP 204
- Detail: none

### PASS — Denied unassigned project DELETE leaves row intact

- Stage: Stage 2
- Expected: Count remains 1
- Actual: Administrative count
- Detail: remaining=1

### PASS — Manager cannot delete assigned location

- Stage: Stage 2
- Expected: 0 rows / denial
- Actual: HTTP 204
- Detail: none

### PASS — Denied location DELETE leaves location intact

- Stage: Stage 2
- Expected: Count remains 1
- Actual: Administrative count
- Detail: remaining=1

### PASS — Owner assigns active manager project membership

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"c72e98c9-939d-43e1-888a-5c8b3eae0a1c","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","project_id":"cd7be95a-5d95-4e09-bd20-b74e692f1f05","user_id":"e216069e-544e-4e00-b8ec-942b7df96ced","created_at":"2026-12-23T19:20:35.472966+00:00"}]

### PASS — Owner assigns active employee

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"7577cc3d-0c1f-4240-b020-d270995e592d","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","project_id":"cd7be95a-5d95-4e09-bd20-b74e692f1f05","user_id":"d7f7fd13-1ea4-4a8e-b7d6-d94a3ec77fcf","created_at":"2026-12-23T19:20:35.590558+00:00"}]

### PASS — Manager assigns active employee with location grant

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"8a2fea6f-df4e-43c2-a6ac-ee5c72f83851","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","project_id":"cd7be95a-5d95-4e09-bd20-b74e692f1f05","user_id":"ed56b498-863a-4422-8bf1-d3bf710815cb","created_at":"2026-12-23T19:20:35.728852+00:00"}]

### PASS — Manager cannot assign active employee without location grant

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"project_members\""}

### PASS — Manager cannot assign a_pending

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Project assignment requires an active company membership"}

### PASS — Manager cannot assign a_suspended

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Project assignment requires an active company membership"}

### PASS — Manager cannot assign b_member

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Project assignment requires an active company membership"}

### PASS — Manager cannot assign themselves

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"project_members\""}

### PASS — Suspending employee removes project memberships

- Stage: Stage 2
- Expected: 0 rows
- Actual: Administrative count
- Detail: remaining=0

### PASS — Suspension leaves location memberships intact

- Stage: Stage 2
- Expected: Count remains 1
- Actual: Administrative count
- Detail: count=1

### PASS — Suspended employee loses location access

- Stage: Stage 2
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Suspended employee loses project access

- Stage: Stage 2
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Reactivation does not restore project memberships

- Stage: Stage 2
- Expected: 0 rows
- Actual: Administrative count
- Detail: remaining=0

### PASS — Authenticated direct owner-membership PATCH has no privilege path

- Stage: Stage 2
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT UPDATE ON public.company_members TO authenticated;","message":"permission denied for table company_members"}

### PASS — Owner role remains unchanged after denied direct PATCH

- Stage: Stage 2
- Expected: owner/active
- Actual: Administrative row
- Detail: [{"role":"owner","status":"active"}]

### PASS — Demoting sole active owner is rejected

- Stage: Administrative Trigger Test
- Expected: SQLSTATE 23514
- Actual: Local Supabase CLI failed: Target: local stack (127.0.0.1:54322)
failed to execute query: error: A company must retain at least one active owner
Try rerunning the command with --debug to troubleshoot the error.

- Detail: Local Supabase CLI failed: Target: local stack (127.0.0.1:54322)
failed to execute query: error: A company must retain at least one active owner
Try rerunning the command with --debug to troubleshoot the error.


### PASS — Failed sole-owner demotion leaves owner unchanged

- Stage: Administrative Trigger Test
- Expected: owner/active
- Actual: Administrative row
- Detail: [{"role":"owner","status":"active"}]

### PASS — Deleting sole active owner is rejected

- Stage: Administrative Trigger Test
- Expected: SQLSTATE 23514
- Actual: Local Supabase CLI failed: Target: local stack (127.0.0.1:54322)
failed to execute query: error: A company must retain at least one active owner
Try rerunning the command with --debug to troubleshoot the error.

- Detail: Local Supabase CLI failed: Target: local stack (127.0.0.1:54322)
failed to execute query: error: A company must retain at least one active owner
Try rerunning the command with --debug to troubleshoot the error.


### PASS — Failed sole-owner delete leaves membership intact

- Stage: Administrative Trigger Test
- Expected: Count 1 owner/active
- Actual: Administrative row
- Detail: [{"role":"owner","status":"active"}]

### PASS — Owner, admin, accountant default to company_wide access_scope

- Stage: Stage 3
- Expected: company_wide
- Actual: company_wide/company_wide/company_wide
- Detail: [{"access_scope":"location_scoped","role":"manager","user_id":"e216069e-544e-4e00-b8ec-942b7df96ced"},{"access_scope":"location_scoped","role":"manager","user_id":"fa0dbdea-a497-4c7e-a4f4-14035b80cdb5"},{"access_scope":"company_wide","role":"accountant","user_id":"04da1698-c483-4cde-9d88-bd118c5881c6"},{"access_scope":"location_scoped","role":"employee","user_id":"d7f7fd13-1ea4-4a8e-b7d6-d94a3ec77fcf"},{"access_scope":"location_scoped","role":"employee","user_id":"52e481d7-5281-441e-a846-3f165650d456"},{"access_scope":"location_scoped","role":"employee","user_id":"4a55b2d2-dcec-47eb-81f6-d8bb5d31437a"},{"access_scope":"location_scoped","role":"employee","user_id":"02f293c1-c95d-467f-8db8-e1db50b94a74"},{"access_scope":"company_wide","role":"owner","user_id":"cb489b65-5732-4f7c-b829-82c67952cf3d"},{"access_scope":"company_wide","role":"admin","user_id":"ff59443c-c08a-4c29-9c6a-4b108fd468b8"},{"access_scope":"location_scoped","role":"employee","user_id":"ed56b498-863a-4422-8bf1-d3bf710815cb"}]

### PASS — Manager and employee default to location_scoped access_scope

- Stage: Stage 3
- Expected: location_scoped
- Actual: location_scoped/location_scoped
- Detail: none

### PASS — Company-wide manager creates unlocated project

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 200
- Detail: "2e51e12b-59bd-44de-87e2-196d85c56b84"

### PASS — Company-wide manager reads all company locations

- Stage: Stage 3
- Expected: A1 and A2+
- Actual: HTTP 200
- Detail: [{"id":"f05a4572-763d-454b-bf5e-bb044897af7f","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd manager permitted update"},
 {"id":"7823fa7f-c861-4949-82bb-acbb482631a4","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Location A2"}]

### PASS — Owner grants orders module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"208ace19-e74c-49b8-81f0-ed223360aba4","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","user_id":"ed56b498-863a-4422-8bf1-d3bf710815cb","module":"orders","can_read":true,"can_write":true,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T19:20:55.002338+00:00","updated_at":"2026-12-23T19:20:55.002338+00:00"}]

### PASS — Admin grants sales module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"9230086f-289c-4ae0-a11e-c96da88ccb95","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","user_id":"ed56b498-863a-4422-8bf1-d3bf710815cb","module":"sales","can_read":true,"can_write":false,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T19:20:55.03411+00:00","updated_at":"2026-12-23T19:20:55.03411+00:00"}]

### PASS — Admin cannot grant permissions to owner

- Stage: Stage 3
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"company_member_permissions\""}

### PASS — Employee cannot self-grant module permissions

- Stage: Stage 3
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"company_member_permissions\""}

### PASS — Manager cannot grant module permissions

- Stage: Stage 3
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"company_member_permissions\""}

### PASS — Employee reads own module permissions

- Stage: Stage 3
- Expected: orders and sales
- Actual: HTTP 200
- Detail: [{"module":"orders","can_read":true,"can_write":true},
 {"module":"sales","can_read":true,"can_write":false}]

### PASS — Write permission without read permission is rejected

- Stage: Stage 3
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"new row for relation \"company_member_permissions\" violates check constraint \"company_member_permissions_read_implied\""}

### PASS — Owner cannot grant module permission to pending member

- Stage: Stage 3
- Expected: Trigger denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Module permissions require an active company membership"}

### PASS — Owner creates online sales channel without location

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"370893bb-ac08-48f7-b6e0-557aaa375868","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","default_location_id":null,"name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd FB Clothing Page","channel_type":"facebook_page","external_handle":"@fb-clothing","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T19:20:55.072123+00:00","updated_at":"2026-12-23T19:20:55.072123+00:00"}]

### PASS — Owner creates product

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"02ea84da-18dd-43fb-a0d9-91a5fed65c78","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","category_id":null,"name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd Linen Kurta","sku_prefix":"LK","description":null,"has_variants":true,"is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T19:20:55.079674+00:00","updated_at":"2026-12-23T19:20:55.079674+00:00"}]

### PASS — Owner creates product variant

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"a3b750c0-f62b-437f-bd12-380ed92d283a","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","product_id":"02ea84da-18dd-43fb-a0d9-91a5fed65c78","sku":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd-LK-M-OLIVE","title":"M / Olive","attributes":{"size": "M", "color": "Olive"},"cost_price":12,"selling_price":25,"currency":"USD","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_at":"2026-12-23T19:20:55.11006+00:00","updated_at":"2026-12-23T19:20:55.11006+00:00"}]

### PASS — Employee without sales/inventory permission cannot read products

- Stage: Stage 4
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Employee without sales write permission cannot create channel

- Stage: Stage 4
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"sales_channels\""}

### PASS — Employee with sales read permission reads channels

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 200
- Detail: [{"id":"370893bb-ac08-48f7-b6e0-557aaa375868","name":"astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd FB Clothing Page"}]

### PASS — Employee with sales read-only cannot create product

- Stage: Stage 4
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"products\""}

### PASS — Company B owner cannot read Company A products

- Stage: Stage 4
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Owner cannot directly modify imported external product

- Stage: Stage 4
- Expected: Trigger denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Imported external records cannot be modified directly"}

### PASS — Owner sets initial virtual stock (location_id NULL)

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 200
- Detail: "94bbbbd3-176c-45e5-add9-bb2debd20e6b"

### PASS — Location-scoped employee cannot create unlocated order

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Access to this location scope is denied"}

### PASS — Company-wide employee creates online order & reserves stock

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 200
- Detail: "0889726b-2b43-4484-987e-8c591b30b15f"

### PASS — Order exceeding available virtual stock is rejected

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Insufficient available stock for SKU astro_rls_test_436bd6735bc840e9bd1fc860257d2cdd-LK-M-OLIVE"}

### PASS — Accountant records channel expense without location

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"9e001c12-88a5-4f39-828d-90f699014f30","company_id":"7f84c984-ec40-477f-b08a-7f629ab5b92d","location_id":null,"sales_channel_id":"370893bb-ac08-48f7-b6e0-557aaa375868","category":"Marketing / Ads","description":"FB Boost","amount":15,"currency":"USD","incurred_on":"2026-12-23","data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T19:20:57.599605+00:00","updated_at":"2026-12-23T19:20:57.599605+00:00"}]

### PASS — Employee without finance permission cannot read expenses

- Stage: Stage 5
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Owner BI summary aggregates native and imported orders

- Stage: Stage 6
- Expected: gross_revenue=155
- Actual: HTTP 200
- Detail: [{"total_orders":2,"delivered_orders":1,"returned_orders":0,"gross_revenue":155,"total_cogs":24,"gross_profit":131,"total_expenses":15,"net_profit":116,"outstanding_cod":55,"delivery_success_rate":100.0,"return_rate":0.0}]

### PASS — Accountant can read company BI summary

- Stage: Stage 6
- Expected: Success
- Actual: HTTP 200
- Detail: [{"total_orders":2,"delivered_orders":1,"returned_orders":0,"gross_revenue":155,"total_cogs":24,"gross_profit":131,"total_expenses":15,"net_profit":116,"outstanding_cod":55,"delivery_success_rate":100.0,"return_rate":0.0}]

### PASS — Employee without analytics permission is denied BI summary

- Stage: Stage 6
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Analytics read permission is required"}

### PASS — Company B owner cannot read Company A BI summary

- Stage: Stage 6
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Analytics read permission is required"}

### PASS — Owner registers integration connection

- Stage: Stage 7
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"8361f7d6-619c-4c10-9d71-1d303928d64f"}]

### PASS — vault_secret_id column is inaccessible to authenticated role

- Stage: Stage 7
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.integration_connections TO authenticated;","message":"permission denied for table integration_connections"}

### PASS — Idempotent import_external_orders imports new and skips duplicate

- Stage: Stage 7
- Expected: imported=1, skipped=1
- Actual: HTTP 200
- Detail: {"errors": [], "failed": 0, "run_id": "dce6aac5-339b-4b21-8e18-b1262e63a57f", "skipped": 1, "imported": 1, "received": 2}

### PASS — Employee without integrations permission cannot import orders

- Stage: Stage 7
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Integrations write permission is required"}

## Totals

- PASS: 121
- FAIL: 0
- BLOCKED: 0
- Static PASS: 5
- Static FAIL: 0

## Cleanup

- Success: true
- Remaining verification data: none
