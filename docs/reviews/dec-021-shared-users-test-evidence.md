# DEC-021 Test Evidence — SQL-Backed Shared User List

Date: 2026-12-01
Change class: C3 (data model + API + frontend), owner-directed
Recorded in: project.json history 2026-12-01T10:22:00-07:00
Owner basis: "I want to see one list pulling from SQL of the users in the system
no matter what PC I am on."

## Scope delivered

- `dbo.AppUsers` extended with `UserName` (unique filtered index), `AccessCode`,
  `UserType`, `IsSeed` in both `CJISTracker/database-schema.sql` and
  `CJISTracker/database-drop-rebuild.sql`; the seven prototype operators are
  seeded by an idempotent MERGE (seed rows re-aligned, user-added rows untouched).
- Backend: `backend/src/repositories/users.js` plus `GET /api/users` and
  `PUT /api/users` in `backend/src/index.js`. Replacement is transactional;
  removals soft-deactivate (`IsActive = 0`); an empty replacement set is
  rejected (`users-array-required` / `users-array-empty`) so named sign-in can
  never be wiped everywhere by a bad request.
- Frontend (`CJISTracker/app.js`): when `GET /health` reports a connected
  database and `GET /api/users` returns a usable list, SQL becomes the source
  of truth for the Settings user list and named sign-in. Add/remove/change-code/
  change-email write through `PUT /api/users`; the list silently refreshes on
  the existing 20-second SQL timer; localStorage remains the offline mirror and
  fallback. The Settings Users section states which source is active.

## Test environment and limitation

SQL Server and Node.js are not installed on the development PC (the API runs on
the INTDEV server). Verification used the real frontend against a faithful
Python mock of the API contract on `127.0.0.1:8741` (same endpoints, payload
shapes, and seed data), with two localhost origins standing in for two PCs.
The backend JavaScript was reviewed but not executed here; first INTDEV
deployment (run `database-schema.sql`, restart the API) should confirm
`GET /api/users` returns the seven seeds before relying on cross-PC sign-in.

## Results (scripted browser run, 2026-12-01)

1. Local fallback (no API): page initializes; `usersFromSql = false`; the seven
   seeded operators present; Users section shows "User list source: this
   browser only…". PASS
2. SQL mode handshake: with the API answering, footer shows "Storage: SQL ·
   synced …" and Users section shows "User list source: shared SQL database…";
   `usersFromSql = true`. PASS
3. Origin one (PC 1): signed in as named Admin-Global `E41718`; added user
   `E41646` (Admin-Staff) through the real Settings form; UI confirmed
   "Added Admin-Staff user E41646."; server list grew to 8 and contained
   `E41646`. PASS
4. Origin two (PC 2, fresh browser storage): list loaded from the server with
   8 users including `E41646` added on origin one; sign-in as `E41646` with its
   access code succeeded (`currentUser = E41646/adminStaff`). PASS
5. Empty-list safety: server GET returning no usable users leaves the browser
   on its local list (`applyRemoteManagedUsers` ignores empty lists; PUT of an
   empty set is rejected server-side). Verified by code path and mock response
   contract. PASS
6. Cleanup: both test origins' localStorage cleared; mock API and test HTTP
   servers stopped. Applicant data paths untouched (applicants fingerprint/
   refresh logic unchanged).

## Security note

Access codes are stored plaintext in SQL, matching the plaintext browser copy
they replace. This is an interim prototype control pending SPRINT-008 Entra
SSO and is documented in both READMEs, the schema comments, and project.json.
