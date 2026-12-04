# Browser Data Backup and Restore Runbook

Status: ACTIVE — operational runbook
Owner: Brett (operations authority)
Date: 2026-12-03
Applies to: CJIS Applicant Tracker (browser SPA + localhost SQL API)

## Background

Before DEC-021 and the December 2026 SQL cutover, applicant records and the
named-user list lived only in each browser's `localStorage` — per PC, per
browser, per site origin. After the cutover, SQL Server (`TRACKERAPP_TEST`
via the `ClearanceTrackerApi` service) is the source of truth: on every page
load and on a periodic refresh, the app **replaces** the in-memory list AND
the browser's `localStorage` copy with whatever SQL returns. The app never
pushes pre-existing local records into an empty SQL database automatically
(deliberate guard in `app.js` `initSqlPersistence`).

Consequence: if the SQL `Applicants` table is empty (fresh schema run,
drop-rebuild, new environment), **merely opening the tracker wipes that
browser's local records**. Signing in is not required for the wipe.

This runbook was validated during the 2026-12-03 recovery, when the INTDEV
database came online empty and local records were restored from a backup.

## localStorage keys used by the tracker

| Key | Contents |
|---|---|
| `cjisApplicantTracker.records` | Applicant records (JSON array, includes archived) |
| `cjisApplicantTracker.changeLog` | Audit/change log events |
| `cjisApplicantTracker.accessCodes` | View-level access codes (plaintext prototype PINs) |
| `cjisApplicantTracker.optionLists` | Dropdown option lists |
| `cjisApplicantTracker.managedUsers` | Named user list (offline mirror of dbo.AppUsers) |
| `cjisApplicantTracker.seedBatch` | Import/seed batch marker |

## Step 1 — Back up BEFORE opening the tracker normally

Run this on every PC/browser whose local data matters, **before** the page is
allowed to talk to the API.

If the tracker has NOT been opened on this PC since the SQL change:

1. Open a new tab, press **F12**, go to the **Network** tab, check **Offline**.
   (This prevents the page from reaching the API and wiping local data.)
2. Load the tracker URL. The app falls back to localStorage; nothing is lost.
3. Go to the **Console** tab and run:

```javascript
const backup = {};
for (let i = 0; i < localStorage.length; i++) {
  const k = localStorage.key(i);
  backup[k] = localStorage.getItem(k);
}
const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
const a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = "tracker-backup-" + location.hostname + "-" + new Date().toISOString().slice(0, 10) + ".json";
a.click();
```

4. A file like `tracker-backup-<host>-<date>.json` lands in Downloads.
5. Uncheck **Offline**.

Handling of the backup file:

- It contains the plaintext prototype access codes — treat it like a password
  file. Keep it on a controlled drive; do not email it or commit it to git.
- If any records carried uploaded documents, the backup is the ONLY copy of
  those attachments. Documents are browser-only and are never stored in SQL
  (the save path sets `documents: []`).
- No DOB/SSN/CJI is present (DEC-012/DEC-017 exclude them from the app).

## Step 2 — Verify the backup contents (writes nothing)

On any tracker page, F12 → Console. Do NOT paste the whole file into the
console (a multi-MB paste trips DevTools' own `console-history` quota and is
error-prone). Use a file picker instead:

```javascript
const input = document.createElement("input");
input.onchange = async () => {
  const backup = JSON.parse(await input.files[0].text());
  const records = JSON.parse(backup["cjisApplicantTracker.records"] || "[]");
  alert("Records in backup: " + records.length + "\nKeys: " + Object.keys(backup).join(", "));
};
input.type = "file";
input.click();
```

Expected: the record count you remember. If 0, the records live under a
different key — inspect the listed keys before proceeding.

## Step 3 — Restore: push the backed-up records into SQL

This is the validated recovery path (2026-12-03). It PUTs the records to the
API exactly the way the app itself saves, including the same field hygiene
(strip DOB/SSN defensively, clear `documents`).

On the tracker page, F12 → Console, paste, press Enter, pick the backup file:

```javascript
const input = document.createElement("input");
input.onchange = async () => {
  try {
    const backup = JSON.parse(await input.files[0].text());
    const raw = backup["cjisApplicantTracker.records"];
    if (!raw) { alert("Records key not found. Keys:\n" + Object.keys(backup).join("\n")); return; }
    const records = JSON.parse(raw);
    if (!records.length) { alert("Backup contains 0 records — stopping."); return; }
    const ok = confirm("Found " + records.length + " records (first: " +
      (records[0].lastName || "?") + ", " + (records[0].firstName || "?") +
      ").\n\nPush these to the SQL database?");
    if (!ok) return;
    const cleaned = records.map((r) => {
      const n = { ...r };
      delete n.dateOfBirth;
      delete n.socialSecurityNumber;
      n.documents = [];
      return n;
    });
    const resp = await fetch(`${SQL_API_BASE}/api/applicants`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records: cleaned }),
    });
    alert("Push result: HTTP " + resp.status + "\n" + (resp.ok ? "SUCCESS" : await resp.text()));
    if (resp.ok) location.reload();
  } catch (e) {
    alert("FAILED: " + (e.message || e));
  }
};
input.type = "file";
input.click();
```

Outcomes:

- `Push result: HTTP 200 SUCCESS` then reload → records visible and now in
  SQL; every PC sees them.
- `413` → payload too large for the API body limit; reduce or split, or load
  the records server-side.
- `503` → the API cannot reach SQL; fix the database connection first
  (check `/health` and the service account login).

## Step 4 — Post-restore verification

1. The restoring browser shows the expected records after reload.
2. Open the tracker on a **second PC**: the same records appear (proves the
   SQL round-trip).
3. Spot-check: one archived record, one record with a TCN, the metrics tiles.
4. Footer/status should indicate SQL-backed storage, not "this browser".

## Alternative restores

- **CSV re-import**: if the local data originated from a MasterSheet CSV
  import and nothing was hand-edited since, signing in as admin and re-running
  the CSV import is equivalent and simpler. Imports save through the normal
  path, which writes to SQL.
- **localStorage-only restore** (no SQL write): load each key back with
  `Object.entries(backup).forEach(([k, v]) => localStorage.setItem(k, v))`.
  NOTE: while SQL mode is active this is futile for records — the next page
  load overwrites them from SQL again. Only useful for `accessCodes`,
  `optionLists`, or `changeLog`, or when the API is offline.

## Known pitfalls (observed 2026-12-03)

- Opening the page at all is enough to wipe local records when SQL is empty —
  back up FIRST, using DevTools Offline mode if needed.
- Pasting a multi-MB backup directly into the console throws
  `'console-history' ... exceeded the quota`; use the file-picker snippets.
- Chrome's "Password forms should have username fields" console warning is
  page noise, not an error from these snippets.
- The change log (`cjisApplicantTracker.changeLog`) remains per-browser; a
  restore does not merge audit history across PCs.
