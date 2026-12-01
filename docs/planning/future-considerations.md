# Future Considerations

Status: DRAFT
Owner: Product and governance authorities — TBD
Version: 0.1.0 (document draft)
Approval: Pending
Date: 2026-10-05

Recommendations are not approvals or authorized work.

| ID | Consideration | Recommendation | Owner | Rationale |
| --- | --- | --- | --- | --- |
| FC-001 | Automated governance enforcement | FUTURE | Governance authority — TBD | Explicitly deferred by initialization request. No enforcement software or workflow is created. |
| FC-002 | Tool-specific governance adapters | FUTURE | Technical and governance authorities — TBD | Explicitly deferred by initialization request. No adapters are created. |
| FC-003 | Admin Console Security & Authentication (MFA, SSO, session management, API keys & webhooks) | FUTURE | Security/privacy and technical authorities — TBD | Owner requested placeholder sections on the Admin Console. Not authorized work. On 2026-10-23 the owner directed SAML for this application instead of an Entra OIDC app registration. Live SAML login is not implemented. DEC-015 remains the earlier Entra ID record. |
| FC-004 | Admin Console Users, Roles & Permissions (directory table, custom roles builder, bulk actions) | FUTURE | Product and security/privacy authorities — TBD | Owner requested placeholder sections. Prototype Admin / Read Only users remain the only active access-control functions. See also FC-008 (required Email Address on Access control → Users for next version). |
| FC-005 | Admin Console System Preferences & Feature Flags (global defaults, feature toggles, rate limiting) | FUTURE | Technical and product authorities — TBD | Owner requested placeholder sections. Controls are not connected and do not change tracker behavior. |
| FC-006 | Admin Console Audit Logs & Compliance (server-side immutable activity stream) | FUTURE | Security/privacy and QA authorities — TBD | Prototype Admin Console Activity Stream is now wired to the browser change log (same trail as the record drawer). Server-side immutable ledger / SQL cutover remains FUTURE. |
| FC-007 | Use the product-owner confirmation checklist in the next application version build-out | FUTURE | Jessica Solis (product) + Annamarie Zambrano (outcome, joint) | Owner: the checklist is for the next version, not this SPRINT-007 prototype. Source files are `docs/planning/product-owner-confirmation-checklist.md` and `.docx` (already in the repo). The Office lock file `~$oduct-owner-confirmation-checklist.docx` is not a source artifact and is not committed. |
| FC-008 | Access control → Users: Email Address column required to create users (next application version) | FUTURE | Product + security/privacy authorities — TBD | Owner direction 2026-11-09: for the next version sprint, Access control → Users must show an Email Address column and require a valid email when creating a user (today email is optional and Admin-Global-only). Candidate attach: SPRINT-008 / next version after 0.1.0-dev; not authorized work until a sprint records it in-scope and `currentAuthorizedWork` is set. |
