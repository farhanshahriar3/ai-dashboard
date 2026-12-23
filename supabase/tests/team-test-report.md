# ASTRO team, invitations and permissions test report

- Generated: 2026-12-23T19:48:52.809Z
- Results: 124 PASS, 0 FAIL
- Stopped early: no
- Cleanup: PASS

| Area | Test | Result |
| --- | --- | --- |
| Team list | Owner sees every member, also suspended ones | PASS |
| Team list | It has emails, locations and permissions | PASS |
| Team list | Admin sees it | PASS |
| Team list | Refused: Manager | PASS |
| Team list | Refused: Accountant | PASS |
| Team list | Refused: Employee | PASS |
| Team list | Refused: Suspended member | PASS |
| Team list | Refused: Pending member | PASS |
| Team list | Refused: Another company | PASS |
| Team list | Signed-out visitors cannot call get_company_team | PASS |
| Team list | Signed-out visitors cannot call get_my_invitations | PASS |
| Team list | Signed-out visitors cannot call invite_company_member | PASS |
| Team list | Signed-out visitors cannot call accept_company_invitation | PASS |
| Team list | Signed-out visitors cannot call remove_company_member | PASS |
| Team list | Signed-out visitors cannot call update_company_member | PASS |
| Invite | Refused: Manager | PASS |
| Invite | Refused: Accountant | PASS |
| Invite | Refused: Employee | PASS |
| Invite | Refused: Suspended member | PASS |
| Invite | Refused: Another company | PASS |
| Invite | Admin cannot invite an admin | PASS |
| Invite | Nobody can invite an owner | PASS |
| Invite | Invalid email refused: "" | PASS |
| Invite | Invalid email refused: "nobody" | PASS |
| Invite | Invalid email refused: "a b@local.test" | PASS |
| Invite | Invalid email refused: "@local.test" | PASS |
| Invite | Active member refused | PASS |
| Invite | Suspended member refused | PASS |
| Invite | Location of another company refused | PASS |
| Invite | Unknown module refused | PASS |
| Invite | Permissions must be a list | PASS |
| Invite | Email is stored trimmed and in lower case | PASS |
| Invite | Duplicate refused | PASS |
| Invite | Owner reads invitations | PASS |
| Invite | Table hidden from: Manager | PASS |
| Invite | Table hidden from: Employee | PASS |
| Invite | Table hidden from: Another company | PASS |
| Invite | Table hidden from: The invited person | PASS |
| Invite | No direct insert, even for the owner | PASS |
| Invite | No direct update, even for the owner | PASS |
| Invite | No direct delete, even for the owner | PASS |
| Accept | The invited person sees it | PASS |
| Accept | Other people do not | PASS |
| Accept | Another account cannot accept it | PASS |
| Accept | An unknown invitation is refused the same way | PASS |
| Accept | Another account cannot decline it | PASS |
| Accept | An unconfirmed email sees nothing | PASS |
| Accept | An unconfirmed email cannot accept | PASS |
| Accept | The invited person joins | PASS |
| Accept | With the role and scope of the invitation | PASS |
| Accept | A location closed in the meantime is skipped | PASS |
| Accept | Writing includes reading, and empty modules are dropped | PASS |
| Accept | It is marked as accepted | PASS |
| Accept | It cannot be used twice | PASS |
| Accept | The other company is unchanged | PASS |
| Accept | The new member sees the company | PASS |
| Remove | Admin removes the manager | PASS |
| Remove | Locations and permissions go too | PASS |
| Remove | Access ends at once | PASS |
| Remove | An old invitation does not bring them back | PASS |
| Revoke | Manager cannot revoke | PASS |
| Revoke | Another company cannot revoke | PASS |
| Revoke | Admin revokes | PASS |
| Revoke | A revoked invitation cannot be accepted | PASS |
| Revoke | It cannot be revoked twice | PASS |
| Expiry | An expired invitation is not shown | PASS |
| Expiry | It cannot be accepted | PASS |
| Expiry | A new one can be sent after that | PASS |
| Revoke | Admin cannot revoke an admin's invitation | PASS |
| Decline | The invited person declines | PASS |
| Decline | A declined invitation cannot be accepted | PASS |
| Accept | Stops working when the sender loses the admin role | PASS |
| Accept | Cannot lift a suspension | PASS |
| Update | Refused: Employee promoting themselves | PASS |
| Update | Refused: Manager promoting themselves | PASS |
| Update | Refused: Admin changing themselves | PASS |
| Update | Refused: Owner changing themselves | PASS |
| Update | Refused: Manager changing an employee | PASS |
| Update | Refused: Admin making an admin | PASS |
| Update | Refused: Admin making an owner | PASS |
| Update | Refused: Owner making a second owner | PASS |
| Update | Refused: Admin changing the owner | PASS |
| Update | Refused: Suspended member | PASS |
| Update | Refused: Another company's owner | PASS |
| Update | Nothing was changed by those | PASS |
| Update | A person outside the team is refused | PASS |
| Update | Admin changes an employee's locations and permissions | PASS |
| Update | A refused change leaves everything as it was | PASS |
| Update | Owner makes an admin | PASS |
| Update | Admins keep no separate grants | PASS |
| Update | Admin cannot change another admin | PASS |
| Update | Admin cannot suspend another admin | PASS |
| Update | Admin cannot remove another admin | PASS |
| Update | Owner takes the admin role back | PASS |
| Update | A closed location cannot be given | PASS |
| Update | No direct write to role | PASS |
| Update | No direct write to status | PASS |
| Suspend | Suspend refused: Manager | PASS |
| Remove | Remove refused: Manager | PASS |
| Suspend | Suspend refused: Themselves | PASS |
| Remove | Remove refused: Themselves | PASS |
| Suspend | Suspend refused: Admin on the owner | PASS |
| Remove | Remove refused: Admin on the owner | PASS |
| Suspend | Suspend refused: The last owner themselves | PASS |
| Remove | Remove refused: The last owner themselves | PASS |
| Suspend | Suspend refused: Another company | PASS |
| Remove | Remove refused: Another company | PASS |
| Suspend | Admin suspends an employee | PASS |
| Suspend | Access ends at once | PASS |
| Suspend | They leave their project teams | PASS |
| Suspend | Their access cannot be edited meanwhile | PASS |
| Suspend | Reactivation restores their access | PASS |
| Suspend | A pending membership cannot be activated this way | PASS |
| Remove | Admin removes an employee | PASS |
| Remove | Their task stays, unassigned | PASS |
| Transfer | Admin cannot transfer ownership | PASS |
| Transfer | Owner transfers and becomes an admin | PASS |
| Transfer | The former owner cannot manage the new one | PASS |
| Concurrency | Admin is demoted while changing an employee | PASS |
| Concurrency | Employee becomes an admin while an admin removes them | PASS |
| Concurrency | Invitation is revoked while being accepted | PASS |
| Concurrency | Sender is suspended while the invitation is accepted | PASS |
| Concurrency | Three invitations at once leave one | PASS |
| Concurrency | Three acceptances at once join once | PASS |
