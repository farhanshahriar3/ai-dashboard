# ASTRO Local Security Test Report

Run identifier: `astro_rls_test_4486f25889fd41478b969b33da580f57`

## Static Inspection

- PASS — Local database target: 127.0.0.1:54322
- PASS — Every migration file is applied, in order, with no extras: 19 applied, 19 files
- PASS — RLS enabled on twenty-five tables: categories:true, companies:true, company_member_permissions:true, company_members:true, customers:true, expenses:true, integration_audit_logs:true, integration_connections:true, integration_sync_runs:true, integration_webhook_events:true, inventory_balances:true, inventory_movements:true, location_members:true, locations:true, order_items:true, orders:true, payments:true, product_variants:true, products:true, profiles:true, project_members:true, projects:true, sales_channels:true, shipments:true, sync_conflicts:true
- PASS — authenticated and service_role role attributes: anon:bypassrls=false, authenticated:bypassrls=false, postgres:bypassrls=true, service_role:bypassrls=true
- PASS — Local Auth database reachable: 36 pre-run auth.users rows

## Test Results

### PASS — Owner reads own profile

- Stage: Stage 1
- Expected: Own row
- Actual: HTTP 200
- Detail: [{"id":"6bb1bd2d-ac59-417a-b3fd-38238d660c83","full_name":null}]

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
- Detail: [{"id":"6501162c-568d-4212-9c15-ed70bf0ad32a","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Company A"}]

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
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A1"},
 {"id":"f8f89816-9144-4080-bc83-cc7a61d7cb41","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A2"}]

### PASS — a_admin reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A1"},
 {"id":"f8f89816-9144-4080-bc83-cc7a61d7cb41","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A2"}]

### PASS — a_accountant reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A1"},
 {"id":"f8f89816-9144-4080-bc83-cc7a61d7cb41","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A2"}]

### PASS — a_manager reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A1"}]

### PASS — a_employee reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A1"}]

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
- Detail: [{"id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Located Project"},
 {"id":"4e7eb183-fb6b-4606-b684-466ba5aa798f","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Unlocated Project"}]

### PASS — a_admin reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Located Project"},
 {"id":"4e7eb183-fb6b-4606-b684-466ba5aa798f","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Unlocated Project"}]

### PASS — a_accountant reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Located Project"},
 {"id":"4e7eb183-fb6b-4606-b684-466ba5aa798f","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Unlocated Project"}]

### PASS — a_manager sees only actual project access

- Stage: Stage 1
- Expected: Located project only
- Actual: HTTP 200
- Detail: [{"id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Located Project"}]

### PASS — a_employee sees only actual project access

- Stage: Stage 1
- Expected: Located and unlocated projects
- Actual: HTTP 200
- Detail: [{"id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Located Project"},
 {"id":"4e7eb183-fb6b-4606-b684-466ba5aa798f","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Unlocated Project"}]

### PASS — Company A employee cannot read Company B projects

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Manager project-member visibility follows policy

- Stage: Stage 1
- Expected: Visible assigned rows
- Actual: HTTP 200
- Detail: [{"project_id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","user_id":"6bb1bd2d-ac59-417a-b3fd-38238d660c83"},
 {"project_id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","user_id":"fe5dcd3e-d6d2-4804-be38-da73c8217c3c"},
 {"project_id":"aca9d56b-22cc-40ba-abe8-c1633737cf4b","user_id":"5db719d5-d080-4113-a8b7-fb5d6eb38f6c"}]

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
- Detail: "bd5bb2ee-b2a6-40f4-8bcd-05f2e04a50fc"

### PASS — a_owner creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"690ccf3c-bcf7-4f65-ac83-7c7d80ac00b2","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","parent_location_id":null,"name":"astro_rls_test_4486f25889fd41478b969b33da580f57 a_owner location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"6bb1bd2d-ac59-417a-b3fd-38238d660c83","created_at":"2026-12-23T17:58:07.915164+00:00","updated_at":"2026-12-23T17:58:07.915164+00:00"}]

### PASS — a_admin creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"2e75f147-11da-4f06-ae1d-735253adba6a","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","parent_location_id":null,"name":"astro_rls_test_4486f25889fd41478b969b33da580f57 a_admin location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"ac887fe6-4cce-4bea-a01d-e215a2d981b7","created_at":"2026-12-23T17:58:07.924504+00:00","updated_at":"2026-12-23T17:58:07.924504+00:00"}]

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
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","parent_location_id":null,"name":"astro_rls_test_4486f25889fd41478b969b33da580f57 manager permitted update","location_type":"retail_store","address":"1 Test Avenue","city":"Test City","country":"US","timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"6bb1bd2d-ac59-417a-b3fd-38238d660c83","created_at":"2026-12-23T17:58:04.382551+00:00","updated_at":"2026-12-23T17:58:07.954337+00:00"}]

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
- Detail: "c902bfa3-34b0-4cb7-898c-a8e3d99d95f2"

### PASS — Admin creates project through RPC

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "eee8a341-ba78-47eb-87d9-c2dc17a017ed"

### PASS — Manager creates project at assigned location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "70583a64-6db1-4b11-9680-d78d6ad67e57"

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
- Detail: [{"id":"d9c270e2-e019-4172-b0c7-f301baa30b9a","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","project_id":"c902bfa3-34b0-4cb7-898c-a8e3d99d95f2","user_id":"fe5dcd3e-d6d2-4804-be38-da73c8217c3c","created_at":"2026-12-23T17:58:10.883081+00:00"}]

### PASS — Owner assigns active employee

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"b365bf5e-0810-43aa-935d-3418747165ad","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","project_id":"c902bfa3-34b0-4cb7-898c-a8e3d99d95f2","user_id":"5d488fad-e5e9-4f15-b49f-740d77caa520","created_at":"2026-12-23T17:58:10.901551+00:00"}]

### PASS — Manager assigns active employee with location grant

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"6125774c-f718-4081-b091-456d5ef07370","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","project_id":"c902bfa3-34b0-4cb7-898c-a8e3d99d95f2","user_id":"5db719d5-d080-4113-a8b7-fb5d6eb38f6c","created_at":"2026-12-23T17:58:10.910362+00:00"}]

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
- Detail: [{"access_scope":"location_scoped","role":"manager","user_id":"fe5dcd3e-d6d2-4804-be38-da73c8217c3c"},{"access_scope":"location_scoped","role":"manager","user_id":"86524245-c0e5-47e0-bf9e-36db4af675d7"},{"access_scope":"company_wide","role":"accountant","user_id":"2c58929a-c8dc-44a1-a4fc-b8323e9e943e"},{"access_scope":"location_scoped","role":"employee","user_id":"5d488fad-e5e9-4f15-b49f-740d77caa520"},{"access_scope":"location_scoped","role":"employee","user_id":"751f4e79-3fcb-4c47-bf06-0c614fa17fb6"},{"access_scope":"location_scoped","role":"employee","user_id":"892fe6b2-b19f-47b1-9a1a-12cab898b9e5"},{"access_scope":"location_scoped","role":"employee","user_id":"5de75c83-9f31-4ac1-a25c-13618e3fc83d"},{"access_scope":"company_wide","role":"owner","user_id":"6bb1bd2d-ac59-417a-b3fd-38238d660c83"},{"access_scope":"company_wide","role":"admin","user_id":"ac887fe6-4cce-4bea-a01d-e215a2d981b7"},{"access_scope":"location_scoped","role":"employee","user_id":"5db719d5-d080-4113-a8b7-fb5d6eb38f6c"}]

### PASS — Manager and employee default to location_scoped access_scope

- Stage: Stage 3
- Expected: location_scoped
- Actual: location_scoped/location_scoped
- Detail: none

### PASS — Company-wide manager creates unlocated project

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 200
- Detail: "6761a52a-4959-4c30-b676-7c255b6914d4"

### PASS — Company-wide manager reads all company locations

- Stage: Stage 3
- Expected: A1 and A2+
- Actual: HTTP 200
- Detail: [{"id":"bd4da170-1487-4287-82df-351654807310","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 manager permitted update"},
 {"id":"f8f89816-9144-4080-bc83-cc7a61d7cb41","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Location A2"}]

### PASS — Owner grants orders module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"5d10712a-5371-4010-bac9-64d59f76e76f","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","user_id":"5db719d5-d080-4113-a8b7-fb5d6eb38f6c","module":"orders","can_read":true,"can_write":true,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T17:58:24.577392+00:00","updated_at":"2026-12-23T17:58:24.577392+00:00"}]

### PASS — Admin grants sales module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"646adf5f-b2cd-4a3c-9c8b-1f928542a219","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","user_id":"5db719d5-d080-4113-a8b7-fb5d6eb38f6c","module":"sales","can_read":true,"can_write":false,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T17:58:24.582695+00:00","updated_at":"2026-12-23T17:58:24.582695+00:00"}]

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
- Detail: [{"id":"20e67952-9d3c-422f-b1e1-a508ddcbfa17","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","default_location_id":null,"name":"astro_rls_test_4486f25889fd41478b969b33da580f57 FB Clothing Page","channel_type":"facebook_page","external_handle":"@fb-clothing","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T17:58:24.614948+00:00","updated_at":"2026-12-23T17:58:24.614948+00:00"}]

### PASS — Owner creates product

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"3b8860d4-8f3e-4d9d-81c9-dfb10d0ed679","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","category_id":null,"name":"astro_rls_test_4486f25889fd41478b969b33da580f57 Linen Kurta","sku_prefix":"LK","description":null,"has_variants":true,"is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T17:58:24.621389+00:00","updated_at":"2026-12-23T17:58:24.621389+00:00"}]

### PASS — Owner creates product variant

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"ad52eefa-a282-4a51-90ac-364d48f00b4b","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","product_id":"3b8860d4-8f3e-4d9d-81c9-dfb10d0ed679","sku":"astro_rls_test_4486f25889fd41478b969b33da580f57-LK-M-OLIVE","title":"M / Olive","attributes":{"size": "M", "color": "Olive"},"cost_price":12,"selling_price":25,"currency":"USD","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_at":"2026-12-23T17:58:24.626138+00:00","updated_at":"2026-12-23T17:58:24.626138+00:00"}]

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
- Detail: [{"id":"20e67952-9d3c-422f-b1e1-a508ddcbfa17","name":"astro_rls_test_4486f25889fd41478b969b33da580f57 FB Clothing Page"}]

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
- Detail: "0e2a3541-c33c-485f-8aed-ca84fe01ed09"

### PASS — Location-scoped employee cannot create unlocated order

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Access to this location scope is denied"}

### PASS — Company-wide employee creates online order & reserves stock

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 200
- Detail: "93eda34d-d883-4457-8df9-6df35c3deee0"

### PASS — Order exceeding available virtual stock is rejected

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Insufficient available stock for SKU astro_rls_test_4486f25889fd41478b969b33da580f57-LK-M-OLIVE"}

### PASS — Accountant records channel expense without location

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"6f07edea-e779-418b-8a86-f3b19c418ac4","company_id":"6501162c-568d-4212-9c15-ed70bf0ad32a","location_id":null,"sales_channel_id":"20e67952-9d3c-422f-b1e1-a508ddcbfa17","category":"Marketing / Ads","description":"FB Boost","amount":15,"currency":"USD","incurred_on":"2026-12-23","data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T17:58:27.597958+00:00","updated_at":"2026-12-23T17:58:27.597958+00:00"}]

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
- Detail: [{"id":"bcd93d58-3e2d-45cc-be5d-e0190d6cd728"}]

### PASS — vault_secret_id column is inaccessible to authenticated role

- Stage: Stage 7
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.integration_connections TO authenticated;","message":"permission denied for table integration_connections"}

### PASS — Idempotent import_external_orders imports new and skips duplicate

- Stage: Stage 7
- Expected: imported=1, skipped=1
- Actual: HTTP 200
- Detail: {"errors": [], "failed": 0, "run_id": "7e035ea1-be6c-4976-83c2-05dadf45db57", "skipped": 1, "imported": 1, "received": 2}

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
