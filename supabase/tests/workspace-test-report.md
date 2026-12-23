# ASTRO projects, tasks, calendar and dashboard test report

- Generated: 2026-12-23T19:47:58.396Z
- Results: 115 PASS, 0 FAIL
- Stopped early: no
- Cleanup: PASS

| Area | Test | Result |
| --- | --- | --- |
| Projects | Owner creates a project through the RPC | PASS |
| Projects | Owner edits a project | PASS |
| Projects | Non-member manager cannot edit it | PASS |
| Projects | Employee cannot edit a project | PASS |
| Projects | Employee cannot create a project | PASS |
| Projects | Other company cannot read it | PASS |
| Projects | Owner deletes a project | PASS |
| Projects | Its tasks and events are deleted with it | PASS |
| Tasks | Task needs neither project nor location | PASS |
| Tasks | Creator is recorded by the database | PASS |
| Tasks | Creator cannot be forged | PASS |
| Tasks | Completion time cannot be forged | PASS |
| Tasks | Manager creates a task in own project | PASS |
| Tasks | Manager creates a task at own location | PASS |
| Tasks | Employee with Projects write creates in own project | PASS |
| Tasks | Company-wide manager creates a company task | PASS |
| Tasks | Create refused: Manager in a project they do not belong to | PASS |
| Tasks | Create refused: Manager at another location | PASS |
| Tasks | Create refused: Location-scoped manager company-wide | PASS |
| Tasks | Create refused: Employee without permission | PASS |
| Tasks | Create refused: Accountant | PASS |
| Tasks | Create refused: Suspended member | PASS |
| Tasks | Create refused: Pending member | PASS |
| Tasks | Create refused: Owner of another company | PASS |
| Tasks | Create refused: signed out | PASS |
| Tasks | Admin sees every task | PASS |
| Tasks | Accountant sees every task | PASS |
| Tasks | Project member sees project tasks | PASS |
| Tasks | Manager outside the project does not | PASS |
| Tasks | Company-wide manager outside the project does not | PASS |
| Tasks | Company-wide manager sees location tasks | PASS |
| Tasks | Employee without permission does not see company tasks | PASS |
| Tasks | Location-scoped manager does not see company tasks | PASS |
| Tasks | Suspended member sees nothing | PASS |
| Tasks | Another company sees nothing | PASS |
| Tasks | Signed-out visitors see nothing | PASS |
| Tasks | Refused: someone from another company | PASS |
| Tasks | Refused: a suspended member | PASS |
| Tasks | Refused: a pending member | PASS |
| Tasks | Refused: an employee outside the project | PASS |
| Tasks | Refused: an employee without the location | PASS |
| Tasks | Refused: another company's project | PASS |
| Tasks | Refused: another company's location | PASS |
| Tasks | Refused: a project and a location together | PASS |
| Tasks | Refused: an unknown status | PASS |
| Tasks | Refused: an unknown priority | PASS |
| Tasks | Refused: an empty title | PASS |
| Tasks | Errors do not reveal who works at another company | PASS |
| Tasks | A company task can go to any active member | PASS |
| Tasks | Assignee sees the task | PASS |
| Tasks | Assignee completes it and the time is recorded | PASS |
| Tasks | Reopening clears the completion time | PASS |
| Tasks | Assignee cannot change the title | PASS |
| Tasks | Assignee cannot change the priority | PASS |
| Tasks | Assignee cannot change the due date | PASS |
| Tasks | Assignee cannot change the description | PASS |
| Tasks | Assignee cannot change the assignee | PASS |
| Tasks | Assignee cannot change the location | PASS |
| Tasks | Assignee cannot change the project | PASS |
| Tasks | Assignee cannot delete it | PASS |
| Tasks | Accountant updates the status of an own task | PASS |
| Tasks | Accountant cannot change someone else's task | PASS |
| Tasks | Manager edits a task in own project | PASS |
| Tasks | Manager cannot move a task out of scope | PASS |
| Tasks | Employee with write edits in own project | PASS |
| Tasks | Employee without delete permission cannot delete | PASS |
| Tasks | A task cannot move to another company | PASS |
| Tasks | Another company cannot edit | PASS |
| Tasks | Another company cannot delete | PASS |
| Tasks | Manager deletes a task in own project | PASS |
| Tasks | A suspended assignee loses the task at once | PASS |
| Tasks | Owner can still edit that task | PASS |
| Tasks | Removing a member keeps the task and clears the assignee | PASS |
| Calendar | Company-wide event needs no location | PASS |
| Calendar | Type milestone is accepted | PASS |
| Calendar | Type general is accepted | PASS |
| Calendar | Every active member sees company events | PASS |
| Calendar | Project member sees project events | PASS |
| Calendar | Others do not see project events | PASS |
| Calendar | Location events stay within the location | PASS |
| Calendar | Accountant sees all events | PASS |
| Calendar | Suspended member sees no events | PASS |
| Calendar | Another company sees no events | PASS |
| Calendar | Create refused: employee without permission | PASS |
| Calendar | Create refused: accountant | PASS |
| Calendar | Create refused: location-scoped manager company-wide | PASS |
| Calendar | Create refused: manager at another location | PASS |
| Calendar | Create refused: another company | PASS |
| Calendar | Create refused: another company's project | PASS |
| Calendar | Create refused: another company's location | PASS |
| Calendar | Create refused: end before start | PASS |
| Calendar | Create refused: a script link | PASS |
| Calendar | Create refused: an unknown type | PASS |
| Calendar | Create refused: a forged creator | PASS |
| Calendar | Manager edits an event in own project | PASS |
| Calendar | Manager cannot make it company-wide | PASS |
| Calendar | Employee cannot edit a company event | PASS |
| Calendar | Employee cannot delete a company event | PASS |
| Calendar | Another company cannot delete it | PASS |
| Calendar | Owner deletes an event | PASS |
| Dashboard | Owner totals leave out the cancelled order | PASS |
| Dashboard | Unpaid cash on delivery is counted | PASS |
| Dashboard | Branch totals match | PASS |
| Dashboard | Business type is returned | PASS |
| Dashboard | Sales match the Analytics page | PASS |
| Dashboard | Location manager counts only own branch | PASS |
| Dashboard | Sections without permission are left out | PASS |
| Dashboard | Employee without permissions gets no money figures | PASS |
| Dashboard | Another company is refused | PASS |
| Dashboard | Suspended member is refused | PASS |
| Dashboard | Signed-out visitors are refused | PASS |
| Dashboard | Other company settings stay private | PASS |
| Concurrency | Suspension overlaps a task update | PASS |
| Concurrency | Permission revocation overlaps a new event | PASS |
| Concurrency | Assignee suspended while being given a task | PASS |
