# Sign-in and Account — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Evidence inspected

- `src/app/login/page.jsx`, `forgot-password/page.jsx`, `update-password/page.jsx`.
- `src/app/auth/callback/route.js`.
- `src/lib/auth/auth-callback-path.mjs`, `auth-submission-error.mjs` and their tests.
- `src/proxy.js`, `src/lib/supabase/server.js`, `src/lib/supabase/client.js`.
- Existing callback path helper explicitly allows only `/` and `/update-password`; proxy sets private no-store headers. Existing helper tests are baseline evidence, not end-to-end account acceptance.

## Inventory

All 44 records are **proposed**. No credentials, auth settings, grants, policies or production data are changed by this inventory.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `SA-001` | P1 | Login page never exposes or persists the password value outside the active form state and sends normalized email only. | `app/login/page.jsx` | SA-002; sign-in privacy | proposed; add component submit payload tests. |
| `SA-002` | P1 | Sign-in requires both email and password and handles empty/whitespace email without making an auth request. | `app/login/page.jsx; auth-submission-error.mjs` | SA-001; input validation | proposed; add invalid-input tests. |
| `SA-003` | P1 | Successful sign-in routes to the authenticated home and refreshes server claims before rendering private workspace data. | `app/login/page.jsx; app/page.jsx` | SA-001; session handoff | proposed; add authenticated browser journey. |
| `SA-004` | P1 | Invalid credentials produce a safe, actionable message without exposing provider internals or confirming account existence. | `auth-submission-error.mjs; auth-submission-error.test.mjs; app/login/page.jsx` | SA-002; error mapping | proposed; extend provider error fixture matrix. |
| `SA-005` | P1 | Signup validates password minimum length and normalized email before submitting; duplicate/invalid addresses show safe guidance. | `app/login/page.jsx` | SA-006; signup validation | proposed; inspect full form rules and add boundary tests. |
| `SA-006` | P1 | Signup redirects confirmation to the same-origin `/auth/callback` and never accepts a user-controlled redirect URL. | `app/login/page.jsx; auth/callback/route.js` | SA-007; confirmation redirect | proposed; add origin and redirect tests. |
| `SA-007` | P1 | Confirmation callback accepts only canonical allowed destinations `/` and `/update-password`; all external, protocol-relative and traversal paths fall back safely. | `auth-callback-path.mjs; auth-callback-path.test.mjs; auth/callback/route.js` | SA-006; open redirect | CI-tested in draft PR [#614](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/614), exact head `879367833a53b5337c3405fd51df8efd87dff60b`; Actions run `50016711604` passed full tests and production build; Preview/device verification pending. |
| `SA-008` | P1 | Callback exchanges a one-time auth code once, redirects only after successful exchange and returns to login on missing/failed/expired code. | `auth/callback/route.js` | SA-007; code exchange | CI-tested in draft PR [#614](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/614), exact head `879367833a53b5337c3405fd51df8efd87dff60b`; Actions run `50016711604` passed full tests and production build; Preview/device verification pending. |
| `SA-009` | P2 | Signup confirmation state clearly distinguishes pending confirmation from a completed signed-in session. | `app/login/page.jsx` | SA-006; signup feedback | proposed; add state transition tests. |
| `SA-010` | P1 | Confirmation resend is available only when sign-in response indicates an unconfirmed email and respects the 60-second cooldown. | `app/login/page.jsx; auth-submission-error.mjs` | SA-009; resend policy | proposed; add countdown/click suppression tests. |
| `SA-011` | P2 | Resend action normalizes email, disables duplicate submissions and reports provider rate limits with an accurate countdown. | `app/login/page.jsx; auth-submission-error.mjs` | SA-010; resend lifecycle | proposed; add rate-limit and double-click tests. |
| `SA-012` | P2 | Login mode switch preserves only safe form state and clears stale success/error messages when switching between sign-in and signup. | `app/login/page.jsx` | SA-001..011; form state | proposed; add mode-switch component tests. |
| `SA-013` | P1 | Forgot-password form normalizes email, suppresses duplicate submissions and sends reset link only to the same-origin callback. | `app/forgot-password/page.jsx` | SA-014; reset request | proposed; add callback URL and payload tests. |
| `SA-014` | P1 | Reset request response avoids account enumeration by using the same neutral success message whether or not an account exists. | `app/forgot-password/page.jsx` | SA-013; enumeration prevention | proposed; assert response copy does not reveal account existence. |
| `SA-015` | P1 | Forgot-password email rate limit returns a 60-second cooldown and prevents repeated requests until cooldown expires. | `app/forgot-password/page.jsx` | SA-013; rate limit | proposed; test timer and duplicate click paths. |
| `SA-016` | P1 | Reset callback destination is restricted to `/update-password` and cannot be overridden by a supplied external `next` parameter. | `app/forgot-password/page.jsx; auth-callback-path.mjs; auth/callback/route.js` | SA-007; reset redirect | proposed; add malicious query-string tests. |
| `SA-017` | P1 | Update-password page requires an active recovery session before calling updateUser; missing/expired sessions show a fresh-link recovery path. | `app/update-password/page.jsx` | SA-018; recovery session | proposed; add session-state tests. |
| `SA-018` | P1 | New password and confirmation must match and meet the minimum length; mismatch/short values never call updateUser. | `app/update-password/page.jsx` | SA-017; password validation | proposed; add boundary tests. |
| `SA-019` | P1 | Successful password update routes to authenticated home only after Supabase confirms the update; errors remain on recovery page. | `app/update-password/page.jsx` | SA-017; update completion | proposed; add success/error route tests. |
| `SA-020` | P2 | Password fields use correct autocomplete semantics and provide a keyboard-accessible visibility toggle without exposing password in accessible name. | `app/login/page.jsx; app/update-password/page.jsx` | SA-018; password UX | proposed; add accessibility assertions. |
| `SA-021` | P1 | All auth callback responses set private no-store cache headers and never allow shared CDN caching of session-specific redirects. | `auth/callback/route.js; proxy.js` | SA-008; auth caching | proposed; add response header tests. |
| `SA-022` | P1 | Proxy refreshes auth claims and updates cookies without losing cookie options or returning a stale response object. | `proxy.js; supabase/server.js` | SA-023; cookie refresh | proposed; add mocked cookie lifecycle tests. |
| `SA-023` | P1 | All authenticated pages and auth-sensitive routes use server-verified claims/user data rather than trusting client-side session state alone. | `app/page.jsx; api/chat/route.js; proxy.js; supabase/server.js` | SA-022; server auth | proposed; audit route auth patterns. |
| `SA-024` | P1 | Auth-dependent pages and proxy responses are marked private/no-store and cannot be cached across different user sessions. | `proxy.js; app/page.jsx; app/login/layout.jsx` | SA-021; cache isolation | proposed; test response headers and route dynamic settings. |
| `SA-025` | P2 | Login metadata and robots directives prevent indexing of sign-in and account recovery screens. | `app/login/layout.jsx; app/layout.jsx` | SA-024; metadata | proposed; verify metadata output. |
| `SA-026` | P1 | Missing/invalid Supabase public configuration produces a safe setup error and never leaks environment values to the browser. | `supabase/client.js; supabase/server.js; app/login/page.jsx` | SA-023; config failure | proposed; add config-absent tests. |
| `SA-027` | P1 | Callback errors distinguish expired/reused links from generic connection failures and guide the user to request a new link. | `auth/callback/route.js; app/login/page.jsx` | SA-008; callback recovery | proposed; add error query handling tests. |
| `SA-028` | P2 | Login and recovery cooldown timers clean up on unmount and cannot update stale component state after navigation. | `app/login/page.jsx; app/forgot-password/page.jsx` | SA-010; timer lifecycle | proposed; add unmount fake-timer tests. |
| `SA-029` | P1 | Auth submission errors map known rate-limit codes to bounded messages and do not render raw Supabase error messages. | `auth-submission-error.mjs; auth-submission-error.test.mjs` | SA-004; error sanitization | proposed; add unknown/error-object cases. |
| `SA-030` | P2 | Signup/sign-in state machine prevents double submit and accurately restores controls after success, error and thrown network exceptions. | `app/login/page.jsx` | SA-001..012; submission lifecycle | proposed; add async rejection and double-click tests. |
| `SA-031` | P1 | Forgot-password and update-password pages remain safe on direct navigation without a valid session and never imply a reset succeeded prematurely. | `app/forgot-password/page.jsx; app/update-password/page.jsx` | SA-013..019; recovery state | proposed; add direct-navigation acceptance. |
| `SA-032` | P2 | Auth pages use explicit labels, appropriate input types, autocomplete, required states and visible focus for every field/control. | `app/login/page.jsx; app/forgot-password/page.jsx; app/update-password/page.jsx` | SA-020; accessibility | proposed; add keyboard and screen-reader review. |
| `SA-033` | P2 | Auth errors and success states are announced through semantic status/alert regions and do not rely on color alone. | `app/login/page.jsx; app/forgot-password/page.jsx; app/update-password/page.jsx` | SA-032; live regions | proposed; add accessibility assertions. |
| `SA-034` | P2 | Auth screens remain usable at 320–430 CSS-pixel widths and landscape orientation without clipped forms or hidden actions. | `globals.css; app/login/page.jsx; app/forgot-password/page.jsx; app/update-password/page.jsx` | SA-032; responsive auth UI | proposed; add mobile viewport visual tests. |
| `SA-035` | P2 | Password manager autofill and paste work correctly without breaking controlled input state or confirmation validation. | `app/login/page.jsx; app/update-password/page.jsx` | SA-018; autofill | proposed; browser acceptance across Chrome/Android and desktop. |
| `SA-036` | P1 | Successful reset/sign-in preserves the existing user workspace and conversation records; no account recovery action resets unrelated data. | `app/update-password/page.jsx; app/page.jsx` | SA-019; data preservation | proposed; authenticated regression test. |
| `SA-037` | P1 | Callback code is never logged, reflected in UI or included in redirect query parameters after exchange. | `auth/callback/route.js` | SA-008; secret hygiene | proposed; add response/log assertions. |
| `SA-038` | P2 | Repeated/expired confirmation links fail safely and do not leave partially authenticated UI state. | `auth/callback/route.js; app/login/page.jsx` | SA-008; replay handling | proposed; add expired/reused code tests. |
| `SA-039` | P2 | Email normalization is consistent across sign-in, signup, resend and password recovery without modifying the password value. | `app/login/page.jsx; app/forgot-password/page.jsx` | SA-001; SA-013; normalization | proposed; add cross-form normalization tests. |
| `SA-040` | P2 | Auth flow has clear navigation between sign-in, signup, forgot password and return-to-login without broken back-button history. | `app/login/page.jsx; app/forgot-password/page.jsx; app/update-password/page.jsx` | SA-012; route navigation | proposed; add browser history acceptance. |
| `SA-041` | P1 | Auth endpoints and client flows do not disclose whether an email is registered except where confirmation state is required for a safe next step. | `app/login/page.jsx; app/forgot-password/page.jsx; auth-submission-error.mjs` | SA-014; privacy | proposed; review every copy/error branch. |
| `SA-042` | P1 | Auth callback and proxy cookie behaviour are verified across same-site redirect, fresh session, expired session and multiple tabs. | `auth/callback/route.js; proxy.js; supabase/server.js` | SA-021..024; session consistency | proposed; multi-tab browser acceptance. |
| `SA-043` | P1 | End-to-end auth acceptance covers signup, email confirmation, sign-in, resend cooldown, password reset, expired links, sign-out and protected home routing. | `app/login/page.jsx; app/auth/callback/route.js; app/forgot-password/page.jsx; app/update-password/page.jsx; proxy.js` | SA-001..042; E2E auth | proposed; authenticated desktop + Android evidence required. |
| `SA-044` | P1 | Sign-in and account release gate requires exact-head CI/build, callback security review, no-store cache verification and no regression to authenticated routes. | `src/lib/auth/*; src/app/login/*; src/app/forgot-password/*; src/app/update-password/*; src/proxy.js` | SA-001..043; release acceptance | proposed; independent security review required. |

## Workstream accounting

- Required Sign-in and Account allocation: 44.
- Records in this inventory: 44.
- Proposed: 42.
- CI-tested: 2 (`SA-007`, `SA-008`).
- Implemented-only / preview-verified / browser/device-verified / production-released: 0.
- One remaining workstream still requires a separate audit and 44 records.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
