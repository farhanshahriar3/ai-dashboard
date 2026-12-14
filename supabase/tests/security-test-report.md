# ASTRO Local Security Test Report

Run identifier: `astro_rls_test_5255d1e4942741dda453a5f5e2109261`

## Static Inspection

- PASS — Local database target: 127.0.0.1:54322
- PASS — Three migration records: 20261213230000, 20261213231000, 20261213232000
- PASS — RLS enabled on seven tables: companies:true, company_members:true, location_members:true, locations:true, profiles:true, project_members:true, projects:true
- PASS — authenticated and service_role role attributes: anon:bypassrls=false, authenticated:bypassrls=false, postgres:bypassrls=true, service_role:bypassrls=true
- PASS — Local Auth database reachable: 0 pre-run auth.users rows

## Test Results

### PASS — Owner reads own profile

- Stage: Stage 1
- Expected: Own row
- Actual: HTTP 200
- Detail: [{"id":"5f80ea0d-dfe0-4f4e-807e-817aaadb2a15","full_name":null}]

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
- Detail: [{"id":"aa0794b9-c440-4228-94bb-5fc41ff46439","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Company A"}]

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
- Detail: [{"id":"0d7d9999-92f3-452d-8605-ce04d945e01e","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A1"},
 {"id":"162ca91c-a9c3-4718-9c31-410e4d8a81ec","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A2"}]

### PASS — a_admin reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"0d7d9999-92f3-452d-8605-ce04d945e01e","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A1"},
 {"id":"162ca91c-a9c3-4718-9c31-410e4d8a81ec","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A2"}]

### PASS — a_accountant reads all Company A locations

- Stage: Stage 1
- Expected: A1 and A2
- Actual: HTTP 200
- Detail: [{"id":"0d7d9999-92f3-452d-8605-ce04d945e01e","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A1"},
 {"id":"162ca91c-a9c3-4718-9c31-410e4d8a81ec","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A2"}]

### PASS — a_manager reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"0d7d9999-92f3-452d-8605-ce04d945e01e","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A1"}]

### PASS — a_employee reads only explicitly assigned location

- Stage: Stage 1
- Expected: A1 only
- Actual: HTTP 200
- Detail: [{"id":"0d7d9999-92f3-452d-8605-ce04d945e01e","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Location A1"}]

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
- Detail: [{"id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Located Project"},
 {"id":"8245fad5-a5e1-48bd-a8d9-5fce96e167cb","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Unlocated Project"}]

### PASS — a_admin reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Located Project"},
 {"id":"8245fad5-a5e1-48bd-a8d9-5fce96e167cb","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Unlocated Project"}]

### PASS — a_accountant reads all Company A projects

- Stage: Stage 1
- Expected: All A projects
- Actual: HTTP 200
- Detail: [{"id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Located Project"},
 {"id":"8245fad5-a5e1-48bd-a8d9-5fce96e167cb","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Unlocated Project"}]

### PASS — a_manager sees only actual project access

- Stage: Stage 1
- Expected: Located project only
- Actual: HTTP 200
- Detail: [{"id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Located Project"}]

### PASS — a_employee sees only actual project access

- Stage: Stage 1
- Expected: Located and unlocated projects
- Actual: HTTP 200
- Detail: [{"id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Located Project"},
 {"id":"8245fad5-a5e1-48bd-a8d9-5fce96e167cb","name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 Unlocated Project"}]

### PASS — Company A employee cannot read Company B projects

- Stage: Stage 1
- Expected: Empty result
- Actual: HTTP 200
- Detail: []

### PASS — Manager project-member visibility follows policy

- Stage: Stage 1
- Expected: Visible assigned rows
- Actual: HTTP 200
- Detail: [{"project_id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","user_id":"5f80ea0d-dfe0-4f4e-807e-817aaadb2a15"},
 {"project_id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","user_id":"ed53b9ae-4ac6-4199-a3da-163ac5cf0da6"},
 {"project_id":"eb67354b-4c4d-4c70-8906-cd6c8d00412f","user_id":"fbc094b9-8c79-489e-b969-e229829f0f48"}]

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
- Detail: "724dde78-afec-48b8-93b4-5fab9b57546b"

### PASS — a_owner creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"6692784b-e0c3-4e24-b1ec-753c2ba93412","company_id":"aa0794b9-c440-4228-94bb-5fc41ff46439","parent_location_id":null,"name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 a_owner location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"5f80ea0d-dfe0-4f4e-807e-817aaadb2a15","created_at":"2026-12-14T19:46:22.916462+00:00","updated_at":"2026-12-14T19:46:22.916462+00:00"}]

### PASS — a_admin creates location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"d03c3876-5a40-4956-8d79-5532145c4f38","company_id":"aa0794b9-c440-4228-94bb-5fc41ff46439","parent_location_id":null,"name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 a_admin location","location_type":"other","address":null,"city":null,"country":null,"timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"8ab37c8b-a066-46d7-9e6c-e7eda4356e9d","created_at":"2026-12-14T19:46:22.929067+00:00","updated_at":"2026-12-14T19:46:22.929067+00:00"}]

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
- Detail: [{"id":"0d7d9999-92f3-452d-8605-ce04d945e01e","company_id":"aa0794b9-c440-4228-94bb-5fc41ff46439","parent_location_id":null,"name":"astro_rls_test_5255d1e4942741dda453a5f5e2109261 manager permitted update","location_type":"retail_store","address":"1 Test Avenue","city":"Test City","country":"US","timezone":null,"contact_name":null,"contact_email":null,"contact_phone":null,"is_active":true,"created_by":"5f80ea0d-dfe0-4f4e-807e-817aaadb2a15","created_at":"2026-12-14T19:46:20.285986+00:00","updated_at":"2026-12-14T19:46:22.949112+00:00"}]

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
- Detail: "97e3f0ff-bcb4-4960-9ef2-09d1e8ec2e6a"

### PASS — Admin creates project through RPC

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "686f64bc-eacc-4af6-ab43-0c821851d4cd"

### PASS — Manager creates project at assigned location

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 200
- Detail: "b682d81a-1782-435f-80c5-0b95c2bad723"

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
- Detail: [{"id":"3486f86a-6b1b-4e9c-ab1c-7486ffd572dc","company_id":"aa0794b9-c440-4228-94bb-5fc41ff46439","project_id":"97e3f0ff-bcb4-4960-9ef2-09d1e8ec2e6a","user_id":"fbc094b9-8c79-489e-b969-e229829f0f48","created_at":"2026-12-14T19:46:25.427023+00:00"}]

### PASS — Owner assigns active employee

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"58514653-e2c5-4170-b356-9402d746d13a","company_id":"aa0794b9-c440-4228-94bb-5fc41ff46439","project_id":"97e3f0ff-bcb4-4960-9ef2-09d1e8ec2e6a","user_id":"7e6bfe8b-b173-4e11-b677-782457bfcd5e","created_at":"2026-12-14T19:46:25.432346+00:00"}]

### PASS — Manager assigns active employee with location grant

- Stage: Stage 2
- Expected: Success
- Actual: HTTP 201
- Detail: [{"id":"7f242120-79b4-46b4-b2dd-fd2c45d0e33e","company_id":"aa0794b9-c440-4228-94bb-5fc41ff46439","project_id":"97e3f0ff-bcb4-4960-9ef2-09d1e8ec2e6a","user_id":"ed53b9ae-4ac6-4199-a3da-163ac5cf0da6","created_at":"2026-12-14T19:46:25.436136+00:00"}]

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

## Totals

- PASS: 86
- FAIL: 0
- BLOCKED: 0
- Static PASS: 5
- Static FAIL: 0

## Cleanup

- Success: true
- Remaining verification data: none
