# ASTRO Local Security Test Report

Run identifier: `astro_rls_test_3ebad124b5d043abad65aee9854cab3f`

## Static Inspection

- PASS — Local database target: 127.0.0.1:54322
- PASS — Every migration file is applied, in order, with no extras: 23 applied, 23 files
- PASS — RLS enabled on twenty-five tables: categories:true, companies:true, company_member_permissions:true, company_members:true, customers:true, expenses:true, integration_audit_logs:true, integration_connections:true, integration_sync_runs:true, integration_webhook_events:true, inventory_balances:true, inventory_movements:true, location_members:true, locations:true, order_items:true, orders:true, payments:true, product_variants:true, products:true, profiles:true, project_members:true, projects:true, sales_channels:true, shipments:true, sync_conflicts:true
- PASS — authenticated and service_role role attributes: anon:bypassrls=false, authenticated:bypassrls=false, postgres:bypassrls=true, service_role:bypassrls=true
- PASS — Local Auth database reachable: 36 pre-run auth.users rows

## Test Results

### PASS — Owner reads own profile

- Stage: Stage 1
- Expected: Own row
- Actual: HTTP 200
- Detail: [{"id":"db19364d-a166-4391-af5b-ae42a1e8deff","full_name":null}]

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
- Detail: [{"id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Company A"}]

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
- Detail: [{"id":"a39c07d2-36ca-410b-8ca1-77971616822a","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A1"},
 {"id":"3384b942-09b7-4e23-9716-5ad4dd951e91","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A2"}]

### PASS — a_admin reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"a39c07d2-36ca-410b-8ca1-77971616822a","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A1"},
 {"id":"3384b942-09b7-4e23-9716-5ad4dd951e91","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A2"}]

### PASS — a_accountant reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"a39c07d2-36ca-410b-8ca1-77971616822a","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A1"},
 {"id":"3384b942-09b7-4e23-9716-5ad4dd951e91","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A2"}]

### PASS — a_manager reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"a39c07d2-36ca-410b-8ca1-77971616822a","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A1"}]

### PASS — a_employee reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"a39c07d2-36ca-410b-8ca1-77971616822a","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A1"}]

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
- Detail: [{"id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Located Project"},
 {"id":"1f53b2f0-b68d-44f6-a9c8-9d35aa33164b","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Unlocated Project"}]

### PASS — a_admin reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Located Project"},
 {"id":"1f53b2f0-b68d-44f6-a9c8-9d35aa33164b","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Unlocated Project"}]

### PASS — a_accountant reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Located Project"},
 {"id":"1f53b2f0-b68d-44f6-a9c8-9d35aa33164b","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Unlocated Project"}]

### PASS — a_manager sees only actual project access

- Stage: Stage 1
- Expected: Located project only
- Actual: HTTP 200
- Detail: [{"id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Located Project"}]

### PASS — a_employee sees only actual project access

- Stage: Stage 1
- Expected: Located and unlocated projects
- Actual: HTTP 200
- Detail: [{"id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Located Project"},
 {"id":"1f53b2f0-b68d-44f6-a9c8-9d35aa33164b","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Unlocated Project"}]

### PASS — Company A employee cannot read Company B projects

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Manager project-member visibility follows policy

- Stage: Stage 1
- Expected: Visible assigned rows
- Actual: HTTP 200
- Detail: [{"project_id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","user_id":"069177a0-7ed4-4d12-b072-27bcf974df75"},
 {"project_id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","user_id":"4a873e97-1cbc-4038-9d8d-fa348c81e2d1"},
 {"project_id":"951d9404-0a6e-4a99-9c07-ecbacd84aa0c","user_id":"db19364d-a166-4391-af5b-ae42a1e8deff"}]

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
- Detail: "2ba3a7e2-7d2f-4cff-9f2f-85533a8843e0"

### PASS — a_owner creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"389966d3-a51f-43e2-a6d0-f44f628f4300","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","parent_location_id":null,"name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f a_owner location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"db19364d-a166-4391-af5b-ae42a1e8deff","created_at":"2026-12-23T19:47:36.927043+00:00","updated_at":"2026-12-23T19:47:36.927043+00:00"}]

### PASS — a_admin creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"a552576e-d731-4638-9141-6c64494ee4a3","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","parent_location_id":null,"name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f a_admin location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"30016796-a89a-4497-b1c4-bf580423d133","created_at":"2026-12-23T19:47:36.940603+00:00","updated_at":"2026-12-23T19:47:36.940603+00:00"}]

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
- Detail: [{"id":"a39c07d2-36ca-410b-8ca1-77971616822a","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","parent_location_id":null,"name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f manager permitted update","location_type":"retail_store","address":"1 Test Avenue","city":"Test City","country":"US","timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"db19364d-a166-4391-af5b-ae42a1e8deff","created_at":"2026-12-23T19:47:32.811377+00:00","updated_at":"2026-12-23T19:47:36.981543+00:00"}]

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
- Detail: "560754de-4967-401b-b679-d2f0974baa5d"

### PASS — Admin creates project through RPC

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "171bb50f-cdb8-4c0e-9093-f631d5681fd1"

### PASS — Manager creates project at assigned location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "51035d3d-1722-4b75-9b58-2949b6bcac62"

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
- Detail: [{"id":"8e8f4d6a-fd03-450a-ae77-c3f51b4595a3","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","project_id":"560754de-4967-401b-b679-d2f0974baa5d","user_id":"069177a0-7ed4-4d12-b072-27bcf974df75","created_at":"2026-12-23T19:47:40.214333+00:00"}]

### PASS — Owner assigns active employee

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"46d05793-ef01-4c43-9587-4efa46a67d0f","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","project_id":"560754de-4967-401b-b679-d2f0974baa5d","user_id":"75f5f2ab-fe6b-48c7-b10c-417797457670","created_at":"2026-12-23T19:47:40.221135+00:00"}]

### PASS — Manager assigns active employee with location grant

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"5f34f7b9-cbde-483e-8fe0-55e82d33f6d5","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","project_id":"560754de-4967-401b-b679-d2f0974baa5d","user_id":"4a873e97-1cbc-4038-9d8d-fa348c81e2d1","created_at":"2026-12-23T19:47:40.228305+00:00"}]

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
- Detail: [{"access_scope":"location_scoped","role":"employee","user_id":"4a873e97-1cbc-4038-9d8d-fa348c81e2d1"},{"access_scope":"location_scoped","role":"manager","user_id":"069177a0-7ed4-4d12-b072-27bcf974df75"},{"access_scope":"location_scoped","role":"manager","user_id":"67a2c3a5-6106-49e7-a286-211464caa36f"},{"access_scope":"company_wide","role":"accountant","user_id":"654012d1-4896-4334-a9b5-23f52fee613d"},{"access_scope":"location_scoped","role":"employee","user_id":"75f5f2ab-fe6b-48c7-b10c-417797457670"},{"access_scope":"location_scoped","role":"employee","user_id":"2fdbbbee-f540-439d-bf4c-9ff8be343f64"},{"access_scope":"location_scoped","role":"employee","user_id":"244f2e4e-0677-4cd8-9b76-e55db6e5bb1d"},{"access_scope":"location_scoped","role":"employee","user_id":"cd13df4d-437e-4b80-b5bc-45b27996cf07"},{"access_scope":"company_wide","role":"owner","user_id":"db19364d-a166-4391-af5b-ae42a1e8deff"},{"access_scope":"company_wide","role":"admin","user_id":"30016796-a89a-4497-b1c4-bf580423d133"}]

### PASS — Manager and employee default to location_scoped access_scope

- Stage: Stage 3
- Expected: location_scoped
- Actual: location_scoped/location_scoped
- Detail: none

### PASS — Company-wide manager creates unlocated project

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 200
- Detail: "0818cca5-a264-42d3-b3d4-513d9cfeaa9f"

### PASS — Company-wide manager reads all company locations

- Stage: Stage 3
- Expected: A1 and A2+
- Actual: HTTP 200
- Detail: [{"id":"3384b942-09b7-4e23-9716-5ad4dd951e91","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Location A2"},
 {"id":"a39c07d2-36ca-410b-8ca1-77971616822a","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f manager permitted update"}]

### PASS — Owner grants orders module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"c70dc37a-616c-463f-9b54-3f19c16cac4f","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","user_id":"4a873e97-1cbc-4038-9d8d-fa348c81e2d1","module":"orders","can_read":true,"can_write":true,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T19:47:52.371003+00:00","updated_at":"2026-12-23T19:47:52.371003+00:00"}]

### PASS — Admin grants sales module permission to employee

- Stage: Stage 3
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"2487f221-c343-4f2c-b2cb-5f47adff7fd5","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","user_id":"4a873e97-1cbc-4038-9d8d-fa348c81e2d1","module":"sales","can_read":true,"can_write":false,"can_delete":false,"can_approve":false,"created_at":"2026-12-23T19:47:52.37818+00:00","updated_at":"2026-12-23T19:47:52.37818+00:00"}]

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
- Detail: [{"module":"sales","can_read":true,"can_write":false},
 {"module":"orders","can_read":true,"can_write":true}]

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
- Detail: [{"id":"7a6b3542-d683-473c-ab84-ae7953faf8ba","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","default_location_id":null,"name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f FB Clothing Page","channel_type":"facebook_page","external_handle":"@fb-clothing","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T19:47:52.412549+00:00","updated_at":"2026-12-23T19:47:52.412549+00:00"}]

### PASS — Owner creates product

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"ff43b072-bda1-4674-9a5d-4df52fd01b72","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","category_id":null,"name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f Linen Kurta","sku_prefix":"LK","description":null,"has_variants":true,"is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T19:47:52.41714+00:00","updated_at":"2026-12-23T19:47:52.41714+00:00"}]

### PASS — Owner creates product variant

- Stage: Stage 4
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"fb48ef2e-17cc-42d0-a173-78e1aa208378","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","product_id":"ff43b072-bda1-4674-9a5d-4df52fd01b72","sku":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f-LK-M-OLIVE","title":"M / Olive","attributes":{"size": "M", "color": "Olive"},"cost_price":12,"selling_price":25,"currency":"USD","is_active":true,"data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_at":"2026-12-23T19:47:52.421623+00:00","updated_at":"2026-12-23T19:47:52.421623+00:00"}]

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
- Detail: [{"id":"7a6b3542-d683-473c-ab84-ae7953faf8ba","name":"astro_rls_test_3ebad124b5d043abad65aee9854cab3f FB Clothing Page"}]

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
- Detail: "66c9c693-98ed-4fcb-a3ac-12de31c47e78"

### PASS — Location-scoped employee cannot create unlocated order

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":null,"message":"Access to this location scope is denied"}

### PASS — Company-wide employee creates online order & reserves stock

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 200
- Detail: "52c36f26-3808-4032-b935-ebda15d18327"

### PASS — Order exceeding available virtual stock is rejected

- Stage: Stage 5
- Expected: Explicit denial
- Actual: HTTP 400, code=23514
- Detail: {"code":"23514","details":null,"hint":null,"message":"Insufficient available stock for SKU astro_rls_test_3ebad124b5d043abad65aee9854cab3f-LK-M-OLIVE"}

### PASS — Accountant records channel expense without location

- Stage: Stage 5
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"6a2b0540-4006-425c-828f-56db915a0d07","company_id":"a667574c-af1b-4a4a-afd6-cd7dc08f9854","location_id":null,"sales_channel_id":"7a6b3542-d683-473c-ab84-ae7953faf8ba","category":"Marketing / Ads","description":"FB Boost","amount":15,"currency":"USD","incurred_on":"2026-12-23","data_origin":"native","external_id":null,"sync_status":"none","last_synced_at":null,"created_by":null,"created_at":"2026-12-23T19:47:54.497816+00:00","updated_at":"2026-12-23T19:47:54.497816+00:00"}]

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
- Detail: [{"id":"528e343d-9264-4ead-bb3b-b6560a2116be"}]

### PASS — vault_secret_id column is inaccessible to authenticated role

- Stage: Stage 7
- Expected: Explicit denial
- Actual: HTTP 403, code=42501
- Detail: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.integration_connections TO authenticated;","message":"permission denied for table integration_connections"}

### PASS — Idempotent import_external_orders imports new and skips duplicate

- Stage: Stage 7
- Expected: imported=1, skipped=1
- Actual: HTTP 200
- Detail: {"errors": [], "failed": 0, "run_id": "b9190852-7a20-40f0-84e1-0824f9898f28", "skipped": 1, "imported": 1, "received": 2}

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
