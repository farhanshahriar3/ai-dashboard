# ASTRO sign-in and onboarding test report

- Generated: 2026-12-23T18:10:38.669Z
- Results: 44 PASS, 0 FAIL
- Stopped early: no
- Cleanup: PASS

| Area | Test | Result |
| --- | --- | --- |
| Route protection | Signed-out visitor is sent to sign-in | PASS |
| Route protection | Signed-out visitor receives no dashboard content | PASS |
| Route protection | The requested page is remembered | PASS |
| Route protection | Sign-in page opens for everyone | PASS |
| Route protection | A forged session cookie is refused | PASS |
| Sign-up | No session before the email is confirmed | PASS |
| Sign-up | Sign-in is refused before confirmation | PASS |
| Sign-up | A short password is refused by the server | PASS |
| Email confirmation | The link returns to the app callback | PASS |
| Email confirmation | The callback signs the user in | PASS |
| Email confirmation | The dashboard opens after confirmation | PASS |
| Email confirmation | A signed-in user skips the sign-in page | PASS |
| Email confirmation | The callback link cannot be reused by someone else | PASS |
| Email confirmation | A used email link shows the sign-in page with a reason | PASS |
| Email confirmation | The callback never redirects to another site | PASS |
| Email confirmation | A resent link confirms the email, and sign-in then works | PASS |
| Profile | Sign-up creates one profile, visible only to its owner | PASS |
| Profile | Every profile field is saved | PASS |
| Profile | Another user's profile cannot be changed | PASS |
| Profile | The profile owner cannot be changed | PASS |
| Profile | An oversized field is refused | PASS |
| Onboarding | Two companies can be created | PASS |
| Onboarding | The creator is the active, company-wide owner of both | PASS |
| Onboarding | A slug that is taken is reported as a duplicate | PASS |
| Onboarding | The failed attempt leaves nothing behind | PASS |
| Onboarding | A signed-out visitor cannot create a company | PASS |
| Company access | Another user sees no companies | PASS |
| Company access | Another user cannot open the company by its id | PASS |
| Company access | Nobody can add themselves to a company | PASS |
| Company access | Roles cannot be edited directly | PASS |
| Company access | A suspended membership does not open the company | PASS |
| Sessions | An expired session that cannot be renewed is signed out | PASS |
| Sessions | Its cookies are cleared | PASS |
| Sessions | An expired session is renewed by the server | PASS |
| Sessions | The renewed session keeps working | PASS |
| Password recovery | The email link opens the new-password page | PASS |
| Password recovery | The new-password page loads | PASS |
| Password recovery | The old password stops working | PASS |
| Password recovery | An unknown address gets the same answer | PASS |
| Sign-in | The new password works | PASS |
| Sign-in | Both companies are there after signing back in | PASS |
| Sign-out | The dashboard closes after signing out | PASS |
| Sign-out | The old session cannot be renewed | PASS |
| Browser code | Contains the public key and never the service-role key | PASS |
