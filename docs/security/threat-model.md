# Threat Model — CJIS Applicant Tracker (0.1.0-dev baseline)

Status: APPROVED — §9 decisions accepted; supports G-SEC for the 0.1.0-dev baseline
Owner: Brett (security/privacy authority and technical owner)
Version: 0.1.0
Approval: Approved 2026-11-09 by security/privacy authority Brett (owner statement:
items in §9 are approved and accepted)
Date: 2026-11-09
Scope: Current development baseline (`developmentVersion` `0.1.0-dev.1`):
browser tracker (`CJISTracker/`) plus optional localhost SQL API (`backend/`).
`currentAuthorizedWork` remains null. SPRINT-008 (live City SSO / Entra or SAML)
remains **out of scope** until that sprint is authorized (separate C4 addendum).

This threat model is the Rule 50 evidence for G-SEC on the current prototype /
distribution-preparation baseline. It does not authorize SPRINT-008, live SSO,
G-CAND, G-REL, or production deployment.

## 1. System under review

| Component | Role | Trust notes |
| --- | --- | --- |
| `CJISTracker/` static UI | Applicant CRUD, PIN/access-code views, Settings, change log (browser) | Served as static files; prototype auth is browser-local |
| Browser `localStorage` | Default persistence for applicants, managed users, PINs, change log, documents metadata | Plaintext in the operator browser profile |
| `backend/` Node API | Optional `127.0.0.1` persistence to SQL Server | Not a production API; no public bind |
| SQL Server `CjisApplicantTracker` | Applicant rows when API + `.env` are configured | Credentials only in gitignored `.env` |
| Future City SSO / Entra or SAML | Production identity (DEC-015; owner later directed SAML) | Scaffolding only; live login not in this baseline |

**Deployment target:** `null` in `project.json`. No production host is in scope.

## 2. Assets

1. Applicant clearance-process records (name, contact, Driver Lic Num, vendor,
   department, role, requestor, cert dates, clearance/access fields, notes).
2. Prototype access codes / managed-user codes (browser storage).
3. Change-log / audit trail (browser today; SQL change-log cutover later).
4. SQL login secrets and any future IdP secrets (must stay out of git).
5. Operator workstation and browser profile (localStorage host).

## 3. Data classification (recorded)

- Classification: internal use (DEC-012 / DEC-017 / DEC-020).
- **In scope:** basic identity/contact needed for clearance tracking, including
  Driver Lic Num (`driversLicense`) per DEC-020.
- **Excluded:** DOB, SSN, CJI. CJIS Security Policy not directly applicable
  while no CJI is stored (DEC-013) — revisit if data scope changes.
- **Privacy:** DEC-014 said PIA not required under the prior no-PII scope;
  DEC-020 is a data-scope change. **Privacy Framework / PIA revisit remains TBD**
  for the security/privacy authority (open G-SEC input).
- No real applicant PII in the repository.

## 4. Trust boundaries

```text
[ Operator workstation ]
        |
        | browser UI (PIN / managed-user codes)
        v
[ CJISTracker static pages ] --localStorage--> [ same browser profile ]
        |
        | HTTP to 127.0.0.1 only (when API enabled)
        v
[ backend Node process ] --TDS/SQL auth--> [ SQL Server ]
        |
        x  (not in this baseline)
        v
[ City SSO / Entra or SAML ]   // future; SPRINT-008 draft
```

Cross-boundary notes:

- Browser ↔ localhost API is **not TLS** in the prototype (HTTP on loopback).
- API does **not** treat prototype PINs as production credentials (DEC-015).
- UI role gating alone is not a production authorization control.
- Documents / change log may remain browser-side even when applicants are in SQL.

## 5. Actors (threat agents)

| Actor | Intent / capability |
| --- | --- |
| Authorized ECC staff (Limited / Records / Admin variants) | Legitimate use; may be over-privileged if codes are shared |
| Local workstation user / admin | Can read browser profile, localStorage, `.env`, SQL if permitted |
| Malicious software on the workstation | Can exfiltrate localStorage, memory, or SQL credentials |
| Network attacker off-host | Limited while API binds `127.0.0.1` only; grows if bind or host changes |
| Supply-chain actor (npm / dependencies) | Compromise of `mssql` or install path |
| Insider with shared PIN knowledge | Impersonation of Limited / Records / Admin views |

## 6. Threats and mitigations (baseline)

Format: **Threat** → impact → current mitigation → residual risk → owner action.

### T-01 Shared or weak prototype PINs
- **Impact:** Unauthorized view/edit of applicant records; false audit actor.
- **Mitigation today:** Operator-set codes; former defaults rejected; README marks
  PINs non-production (DEC-015).
- **Residual:** High for any real data on a shared workstation.
- **Owner action (TBD):** Prohibit real applicant data until production auth;
  record authz model for 0.1.0 distribution vs production.

### T-02 Plaintext localStorage disclosure
- **Impact:** Full applicant set and codes readable from the browser profile.
- **Mitigation today:** Data-protection status check documents plaintext storage;
  no application-level encryption.
- **Residual:** High on shared or unmanaged endpoints.
- **Owner action (TBD):** Endpoint expectations; whether 0.1.0 distribution
  allows localStorage-only operation with real data (expected: no).

### T-03 Localhost API without request authentication
- **Impact:** Any local process can call `GET`/`PUT /api/applicants` if the API
  is running.
- **Mitigation today:** Bind `127.0.0.1` only; not a production API.
- **Residual:** Medium on multi-user machines; critical if bind becomes public.
- **Owner action (TBD):** Confirm no public bind; require server auth before any
  non-loopback or multi-user host (SPRINT-008 class C4).

### T-04 SQL credential exposure
- **Impact:** Database read/write of applicant rows.
- **Mitigation today:** `.env` gitignored; secrets must not be committed;
  prototype trusted-source note for `mssql` only.
- **Residual:** Medium (operator discipline + host file ACLs).
- **Owner action (TBD):** Production secrets management; supply-chain policy
  beyond prototype npm note.

### T-05 Driver Lic Num and contact data misuse / retention
- **Impact:** Sensitive identity field (DEC-020) and contact data exposure or
  over-retention.
- **Mitigation today:** Format validation; DOB/SSN stripped on load; no CJI;
  import excludes raw MasterSheet DL column unless separately governed.
- **Residual:** Medium until Privacy Framework / PIA revisit after DEC-020.
- **Owner action (required for G-SEC):** Complete Privacy Framework / PIA
  revisit; retention/deletion authority TBD.

### T-06 Integrity of Active/InActive and cert dates
- **Impact:** Incorrect clearance-process status presentation.
- **Mitigation today:** Status is calculated from clearance type + cert fields;
  UI highlights driver fields.
- **Residual:** Low–medium (data-entry errors; no server-side business rules yet
  for all paths).
- **Owner action (TBD):** Whether SQL/API must enforce the same rules as the UI.

### T-07 Audit trail gaps
- **Impact:** Incomplete accountability for who changed what.
- **Mitigation today:** Browser change log; SQL `ApplicantChangeLog` exists but
  full cutover / actor binding to Entra user is future work.
- **Residual:** Medium for distribution baseline; high for production claims.
- **Owner action (TBD):** Logging/audit requirements for G-SEC baseline.

### T-08 Dependency / supply-chain compromise
- **Impact:** Malicious code in API process or build tooling.
- **Mitigation today:** Prototype-only trusted source recorded (`mssql` from
  registry.npmjs.org); no production host.
- **Residual:** Accepted for localhost prototype only; production TBD
  (SP 800-204D expansion).
- **Owner action (TBD):** Production supply-chain policy, pinning, monitoring.

### T-09 Premature production / CJIS claims
- **Impact:** Policy or legal exposure if treated as CJIS-certified or
  production-authorized.
- **Mitigation today:** DEC-013; README and Settings check refuse CJIS
  certification claims; G-SEC / G-REL pending.
- **Residual:** Process risk if operators ignore labels.
- **Owner action:** Keep “not production / not CJIS-certified” messaging until
  gates and host decisions say otherwise.

### T-10 Future SSO misconfiguration (out of baseline; tracked)
- **Impact:** Broken authn/authz, privilege escalation, token leakage.
- **Mitigation today:** Not implemented; SPRINT-008 draft; no invented IdP IDs.
- **Residual:** N/A until authorized.
- **Owner action:** Separate C4 threat-model addendum when SPRINT-008 starts.

## 7. STRIDE coverage (summary)

| STRIDE | Covered by |
| --- | --- |
| Spoofing | T-01, T-03, T-10 |
| Tampering | T-03, T-06, T-07 |
| Repudiation | T-07 |
| Information disclosure | T-02, T-04, T-05, T-08 |
| Denial of service | Not material for single-operator localhost prototype — revisit if hosted |
| Elevation of privilege | T-01, T-03, T-10 |

## 8. Explicit non-goals

- Authorizing SPRINT-008 or live Entra/SAML login.
- Satisfying G-CAND or G-REL by this file alone.
- Inventing tenant/client/redirect/role-claim / SAML Entity ID values.
- Claiming encryption at rest, TDE verification, or CJIS certification.
- Enumerating full City policy obligations (broader compliance TBD).

## 9. Owner decisions (APPROVED / ACCEPTED 2026-11-09)

Security/privacy authority Brett approved and accepted the following for the
0.1.0-dev / distribution-preparation baseline (owner statement: “items in 9
are approved and accepted”):

1. **Privacy Framework / PIA revisit after DEC-020:** Completed as a lightweight
   revisit. Privacy Framework 1.0 is **applicable-lightweight** for Driver Lic
   Num and basic contact fields under DEC-020. A formal PIA is **not required**
   for the 0.1.0 distribution-only baseline while real applicant data is
   prohibited under prototype PIN + localStorage controls. MUST revisit again
   before any runtime/production host or further sensitive-data expansion.
2. **Real applicant data under prototype PIN + localStorage:** **No.** Prototype
   PIN/access-code and plaintext localStorage controls MUST NOT be used with
   real applicant data.
3. **Logging/audit minimum (0.1.0 distribution):** Browser change log and
   recorded actor/role fields are the minimum accountability trail for this
   baseline. Server-side immutable ledger / SQL change-log cutover remains
   FUTURE (FC-006) and is required before production audit claims.
4. **Security testing expectations:** Per-sprint Rule 40 / G-TEST evidence as
   already recorded for completed sprints is sufficient for this baseline.
   Additional security-test categories are **not required** for 0.1.0
   distribution. C4 work (including SPRINT-008) still requires a threat-model
   addendum and security review.
5. **Vulnerability/incident contact:** Intake is the security/privacy authority
   (Brett) for this project until a published City intake path is designated.
   Severity and response are proportionate to an internal distribution tool
   with no production host.
6. **Environment separation / backup-recovery:** 0.1.0 target remains
   **distribution** only (no runtime environments in scope). Backup/recovery
   for a distribution artifact is git retention of the release tag/record;
   runtime backup/recovery remains TBD before any production host.
7. **Production authorization model:** DEC-015 City SSO direction, with later
   owner direction toward SAML for this application; server-side RBAC mirroring
   Limited / Records / Admin. Prototype PINs are never production controls.
   IdP identifiers remain TBD — do not invent them.
8. **Residual risks T-01..T-09:** **Accepted** for the 0.1.0 distribution
   preparation scope as documented in §6, contingent on decision (2) (no real
   applicant data under prototype controls). T-10 remains out of baseline until
   SPRINT-008 is authorized.

## 10. Related artifacts

- `project.json` — `security.*`, gates, DEC references
- `.governance/rules/50-security.md`
- `CJISTracker/README.md` — prototype limits; data-protection check
- `backend/README.md` — localhost API non-goals
- `docs/architecture/sso-entra-id.md` — future auth scaffolding
- `docs/planning/sprints/sprint-008-sso-entra-rbac.md` — proposed C4 work

## Revision history

| Date | Change | Actor |
| --- | --- | --- |
| 2026-11-09 | Initial draft; G-SEC work started; gate remains pending | Brett (via agent session recording) |
| 2026-11-09 | §9 decisions approved and accepted; threat model 0.1.0 APPROVED; supports G-SEC | Brett (via agent session recording) |
