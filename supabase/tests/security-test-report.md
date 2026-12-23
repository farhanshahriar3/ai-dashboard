# ASTRO Local Security Test Report

Run identifier: `astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826`

## Static Inspection

- PASS — Local database target: 127.0.0.1:54322
- PASS — Every migration file is applied, in order, with no extras: 20 applied, 20 files
- PASS — RLS enabled on twenty-five tables: categories:true, companies:true, company_member_permissions:true, company_members:true, customers:true, expenses:true, integration_audit_logs:true, integration_connections:true, integration_sync_runs:true, integration_webhook_events:true, inventory_balances:true, inventory_movements:true, location_members:true, locations:true, order_items:true, orders:true, payments:true, product_variants:true, products:true, profiles:true, project_members:true, projects:true, sales_channels:true, shipments:true, sync_conflicts:true
- PASS — authenticated and service_role role attributes: anon:bypassrls=false, authenticated:bypassrls=false, postgres:bypassrls=true, service_role:bypassrls=true
- PASS — Local Auth database reachable: 36 pre-run auth.users rows

## Test Results

### PASS — Owner reads own profile

- Stage: Stage 1
- Expected: Own row
- Actual: HTTP 200
- Detail: [{"id":"d6e0c12e-a95f-4d6c-bf17-874dd8777d4d","full_name":null}]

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
- Detail: [{"id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Company A"}]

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
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A1"},
 {"id":"b00e5d81-4f1f-42ca-92fc-b8a479b93548","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A2"}]

### PASS — a_admin reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A1"},
 {"id":"b00e5d81-4f1f-42ca-92fc-b8a479b93548","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A2"}]

### PASS — a_accountant reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A1"},
 {"id":"b00e5d81-4f1f-42ca-92fc-b8a479b93548","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A2"}]

### PASS — a_manager reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A1"}]

### PASS — a_employee reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A1"}]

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
- Detail: [{"id":"f48f56cc-b535-42d6-85aa-52806c06581e","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Located Project"},
 {"id":"1c66931e-74ae-4021-b7b5-7efd8b27fa8b","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Unlocated Project"}]

### PASS — a_admin reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"f48f56cc-b535-42d6-85aa-52806c06581e","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Located Project"},
 {"id":"1c66931e-74ae-4021-b7b5-7efd8b27fa8b","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Unlocated Project"}]

### PASS — a_accountant reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"f48f56cc-b535-42d6-85aa-52806c06581e","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Located Project"},
 {"id":"1c66931e-74ae-4021-b7b5-7efd8b27fa8b","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Unlocated Project"}]

### PASS — a_manager sees only actual project access

- Stage: Stage 1
- Expected: Located project only
- Actual: HTTP 200
- Detail: [{"id":"f48f56cc-b535-42d6-85aa-52806c06581e","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Located Project"}]

### PASS — a_employee sees only actual project access

- Stage: Stage 1
- Expected: Located and unlocated projects
- Actual: HTTP 200
- Detail: [{"id":"f48f56cc-b535-42d6-85aa-52806c06581e","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Located Project"},
 {"id":"1c66931e-74ae-4021-b7b5-7efd8b27fa8b","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Unlocated Project"}]

### PASS — Company A employee cannot read Company B projects

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Manager project-member visibility follows policy

- Stage: Stage 1
- Expected: Visible assigned rows
- Actual: HTTP 200
- Detail: [{"project_id":"f48f56cc-b535-42d6-85aa-52806c06581e","user_id":"d6e0c12e-a95f-4d6c-bf17-874dd8777d4d"},
 {"project_id":"f48f56cc-b535-42d6-85aa-52806c06581e","user_id":"94c9de00-45a2-445f-8d8f-941730952825"},
 {"project_id":"f48f56cc-b535-42d6-85aa-52806c06581e","user_id":"0bbc512a-b0a5-4052-add1-12363c38ed2c"}]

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
- Detail: "32731fdf-34c2-4d3c-9086-779de54f0719"

### PASS — a_owner creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"bfe80991-8b8a-4bf7-9525-62702094d89c","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","parent_location_id":null,"name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 a_owner location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"d6e0c12e-a95f-4d6c-bf17-874dd8777d4d","created_at":"2026-12-23T18:10:25.733921+00:00","updated_at":"2026-12-23T18:10:25.733921+00:00"}]

### PASS — a_admin creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"b750c538-2593-4abb-b11a-d8b23c8d0e35","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","parent_location_id":null,"name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 a_admin location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"143b7665-8e16-4e14-99b9-9316f5fda35c","created_at":"2026-12-23T18:10:25.757336+00:00","updated_at":"2026-12-23T18:10:25.757336+00:00"}]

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
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","parent_location_id":null,"name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 manager permitted update","location_type":"retail_store","address":"1 Test Avenue","city":"Test City","country":"US","timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"d6e0c12e-a95f-4d6c-bf17-874dd8777d4d","created_at":"2026-12-23T18:10:19.741131+00:00","updated_at":"2026-12-23T18:10:25.809736+00:00"}]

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
- Detail: "e2c129f2-064e-4c6e-a59b-b05973170890"

### PASS — Admin creates project through RPC

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "d3dac1db-1369-412c-a417-363631414e42"

### PASS — Manager creates project at assigned location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "47f1d5c5-a327-42c2-8ce0-04e00b6ea373"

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
- Detail: [{"id":"456dbdb2-bc1d-45ba-9b17-da89d2cca35f","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","project_id":"e2c129f2-064e-4c6e-a59b-b05973170890","user_id":"94c9de00-45a2-445f-8d8f-941730952825","created_at":"2026-12-23T18:10:30.343093+00:00"}]

### PASS — Owner assigns active employee

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"0df3d241-c3a1-4443-aad2-ded2b5f192dd","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","project_id":"e2c129f2-064e-4c6e-a59b-b05973170890","user_id":"e2a023f3-7c29-4281-824b-9558bbaf1508","created_at":"2026-12-23T18:10:30.352704+00:00"}]

### PASS — Manager assigns active employee with location grant

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"b04d7238-9353-4d03-935e-d8f1f70821ed","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","project_id":"e2c129f2-064e-4c6e-a59b-b05973170890","user_id":"0bbc512a-b0a5-4052-add1-12363c38ed2c","created_at":"2026-12-23T18:10:30.363863+00:00"}]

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
- Detail: [{"access_scope":"location_scoped","role":"manager","user_id":"94c9de00-45a2-445f-8d8f-941730952825"},{"access_scope":"location_scoped","role":"manager","user_id":"53f2a057-5863-4abe-a55b-e39802ec7a7d"},{"access_scope":"company_wide","role":"accountant","user_id":"8088bef5-ae22-49d7-b4f4-1dede5cfc3ed"},{"access_scope":"location_scoped","role":"employee","user_id":"e2a023f3-7c29-4281-824b-9558bbaf1508"},{"access_scope":"location_scoped","role":"employee","user_id":"0fff379b-2fb1-4bf3-b7b2-ff0fa042b59c"},{"access_scope":"location_scoped","role":"employee","user_id":"21c3c175-4a32-4b2c-a3e7-5c6c0062e06c"},{"access_scope":"location_scoped","role":"employee","user_id":"925eb5eb-ba22-41f2-81cb-4fb462e34be1"},{"access_scope":"company_wide","role":"owner","user_id":"d6e0c12e-a95f-4d6c-bf17-874dd8777d4d"},{"access_scope":"company_wide","role":"admin","user_id":"143b7665-8e16-4e14-99b9-9316f5fda35c"},{"access_scope":"location_scoped","role":"employee","user_id":"0bbc512a-b0a5-4052-add1-12363c38ed2c"}]

### PASS — Manager and employee default to location_scoped access_scope

- Stage: Stage 3
- Expected: location_scoped
- Actual: location_scoped/location_scoped
- Detail: none

### PASS — Company-wide manager creates unlocated project

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 200
- Detail: "f0d43b10-b77a-4a97-8a4b-050b610b663f"

### PASS — Company-wide manager reads all company locations

- Stage: Stage 3
- Expected: A1 and A2+
- Actual: HTTP 200
- Detail: [{"id":"db8ec7f5-8318-4652-ae8c-2e9602bce0db","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 manager permitted update"},
 {"id":"b00e5d81-4f1f-42ca-92fc-b8a479b93548","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Location A2"}]

### PASS — Owner grants orders module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"0e8d1e14-a395-4c4a-a0d0-8806607b0fec","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","user_id":"0bbc512a-b0a5-4052-add1-12363c38ed2c","module":"orders","can_read":true,"can_write":true,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T18:10:43.084888+00:00","updated_at":"2026-12-23T18:10:43.084888+00:00"}]

### PASS — Admin grants sales module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"cd4b16f1-6f35-4d18-b2d9-b3d6923ee554","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","user_id":"0bbc512a-b0a5-4052-add1-12363c38ed2c","module":"sales","can_read":true,"can_write":false,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T18:10:43.090657+00:00","updated_at":"2026-12-23T18:10:43.090657+00:00"}]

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
- Detail: [{"id":"83337fb7-d88b-41d4-9500-af98fca981fb","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","default_location_id":null,"name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 FB Clothing Page","channel_type":"facebook_page","external_handle":"@fb-clothing","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T18:10:43.114941+00:00","updated_at":"2026-12-23T18:10:43.114941+00:00"}]

### PASS — Owner creates product

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"e0b535a2-01e7-4de0-b559-4ad7d60e52ac","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","category_id":null,"name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 Linen Kurta","sku_prefix":"LK","description":null,"has_variants":true,"is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T18:10:43.119244+00:00","updated_at":"2026-12-23T18:10:43.119244+00:00"}]

### PASS — Owner creates product variant

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"7c61b946-3b61-49c0-9d8b-f43e76495966","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","product_id":"e0b535a2-01e7-4de0-b559-4ad7d60e52ac","sku":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826-LK-M-OLIVE","title":"M / Olive","attributes":{"size": "M", "color": "Olive"},"cost_price":12,"selling_price":25,"currency":"USD","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_at":"2026-12-23T18:10:43.123312+00:00","updated_at":"2026-12-23T18:10:43.123312+00:00"}]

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
- Detail: [{"id":"83337fb7-d88b-41d4-9500-af98fca981fb","name":"astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826 FB Clothing Page"}]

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
- Detail: "cf7888a3-80f9-4ef3-806b-cc905f0783fa"

### PASS — Location-scoped employee cannot create unlocated order

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Access to this location scope is denied"}

### PASS — Company-wide employee creates online order & reserves stock

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 200
- Detail: "d4c0b2af-1d72-48b4-809c-069844ac05e4"

### PASS — Order exceeding available virtual stock is rejected

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Insufficient available stock for SKU astro_rls_test_2e24fdc47a5143d7b0f5acdf7b490826-LK-M-OLIVE"}

### PASS — Accountant records channel expense without location

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"979378a9-6882-4963-b6b0-bd753d99c6b0","company_id":"14e59b47-1819-4a56-a6d0-18f32ac61d4f","location_id":null,"sales_channel_id":"83337fb7-d88b-41d4-9500-af98fca981fb","category":"Marketing / Ads","description":"FB Boost","amount":15,"currency":"USD","incurred_on":"2026-12-23","data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T18:10:45.210556+00:00","updated_at":"2026-12-23T18:10:45.210556+00:00"}]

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
- Detail: [{"id":"2c52f387-285d-45dc-a4f7-5fa419ccf7b2"}]

### PASS — vault_secret_id column is inaccessible to authenticated role

- Stage: Stage 7
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.integration_connections TO authenticated;","message":"permission denied for table integration_connections"}

### PASS — Idempotent import_external_orders imports new and skips duplicate

- Stage: Stage 7
- Expected: imported=1, skipped=1
- Actual: HTTP 200
- Detail: {"errors": [], "failed": 0, "run_id": "71992d8e-703c-4e51-8426-e8977f899021", "skipped": 1, "imported": 1, "received": 2}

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
