# SHIPPER PROGRESS - Kito

Start: 2026-11-26 | Day: 9/90 | Ships: 3/30
Cadence: ship every 3rd day, buffer every 5th
Spec: MASTER_PROMPT.md v1.0.0
Course: COURSE_BOOK.md v1.1
Product: Kito - Uganda 2026 Proforma & Cashflow Engine
Domain: (not yet purchased - using vercel.app URL for now)
Live URL: https://my-app-dr91.vercel.app/
Repo: Nhmtommy/KITO
Stack: Next.js 16.4.6 | TS strict | Tailwind v4 | shadcn/ui | RHF + Zod | Supabase | @react-pdf/renderer | Vercel | Stripe test | Sentry
MVP: user signs up -> UGX proforma + VAT -> compliant PDF -> WhatsApp - under 90s
AI in product: NONE. Build tool only.

## PRE-FLIGHT (deadline 2026-11-25)
- [x] GitHub repo `Nhmtommy/KITO`
- [x] Vercel account
- [x] Node.js LTS installed (v22.14.0)
- [x] Supabase account
- [x] Stripe test account
- [x] Sentry account
- [ ] Kito domain purchased (deferred - vercel.app for now)
- [x] MASTER_PROMPT.md committed
- [x] COURSE_BOOK.md committed
- [x] PROGRESS.md committed (this file)

## CURRENT
- Day: 9 (Ship 3 DONE, Ship 4 in progress)
- Lesson: Supabase Auth (signup, login, logout) + protected /dashboard + business profile
- Checkpoint answered: (pending)
- Audit question answered: (pending)
- Ship task: Ship 4 - Business profile (settings page) -- code complete, pending Vercel deploy
- Ship URL: https://my-app-dr91.vercel.app/
- Last commit hash: af3dd2c
- Blocker: none

## SHIPPED (date | URL | commit | feature)
| # | Date | URL | Commit | Feature |
| - | ---- | --- | ------ | ------- |
| 1 | 2026-11-26 | https://my-app-dr91.vercel.app/ | 5896158 | Landing page (hero, how-it-works, value props, pricing, CTA) |
| 2 | 2026-11-26 | n/a (DB) | 6a086a2 | Supabase schema (6 tables) + RLS + atomic numbering fn |
| 3 | 2026-11-22 | https://my-app-dr91.vercel.app/ | af3dd2c | Auth (signup, login, logout) + protected /dashboard |

## ERRORS + FIXES
- 2026-11-26 | Ship 1 | layout.tsx metadata find/replace corrupted file structure twice | rewrote metadata block cleanly; build verified
- 2026-11-26 | Ship 1 | file-tool path resolution inserted "my-app" incorrectly from drive-root paths | used workspace-root-relative "my-app/..." paths
- 2026-11-26 | Ship 2 | re-run hit "type currency_enum already exists" (partial prior run) | made RUN_ALL_ship2.sql idempotent (reset section first); re-ran clean
- 2026-11-22 | Ship 4 | client-side upsert hit "new row violates row-level security policy for businesses" (browser auth.uid() out of sync with server user.id) | moved the upsert server-side (POST /api/business) so the server reads auth.uid() itself
- 2026-11-22 | Ship 4 | Server Action upsert threw "An unexpected response was received from the server" | replaced the Server Action with a route handler (POST /api/business); the form fetches it directly
- 2026-11-22 | Ship 4 | route handler getUser() returned "Not authenticated" (token refresh race with proxy.ts rotating the session) | switched to getClaims() (local JWT decode, no refresh) + getUser() fallback, and excluded /api from the proxy matcher

## AUDITS
<!-- DATE | SHIP REF | RISK FOUND | FIXED? -->

## VALIDATED CUSTOMER NEEDS
<!-- DATE | WHO | WHAT THEY SAID -->

## HANDOFF
## 2026-11-26 - Ship 1: Landing page -- DONE
URL: https://my-app-dr91.vercel.app/
Commit: 5896158 (origin/main in sync)
Acceptance: live URL loaded and serves full Kito landing (hero + how-it-works + value props + pricing + CTA) -- verified via fetch; local build compiled successfully; lint clean
Files touched: PROGRESS.md (new), app/page.tsx (landing), app/layout.tsx (metadata)
MUST constraints touched: none (Ship 1 is marketing surface only)
Errors encountered: layout.tsx corruption (fixed); path resolution issues (fixed)
Blockers: none
Next ship: Ship 2 (Day 6) - Supabase schema + RLS (tables + RLS enabled)

## 2026-11-26 - Ship 2: Supabase schema + RLS -- DONE
URL: n/a (DB-only ship, no Vercel change)
Commit: 6a086a2 (origin/main in sync)
Acceptance: verified in Supabase SQL Editor -- 6 tables (businesses, clients, items, documents, document_lines, activity_log) all present with relrowsecurity = true (RLS enabled)
Files touched: supabase/migrations/0001_init_schema.sql, 0002_rls_policies.sql, 0003_next_document_number.sql, supabase/RUN_ALL_ship2.sql, supabase/README.md
MUST constraints touched: MUST 6 (atomic numbering) -- function written, no runtime test yet (deferred to Ship 7)
Errors encountered: "type currency_enum already exists" on re-run (partial prior run) -- fixed by making RUN_ALL idempotent
Blockers: none
Next ship: Ship 3 (Day 9) - Auth (signup, login, logout) + /dashboard protected

## 2026-11-22 - Ship 3: Auth (signup, login, logout) + /dashboard protected -- DONE
URL: https://my-app-dr91.vercel.app/
Commit: af3dd2c (origin/main in sync)
Acceptance: login, signup, logout, callback route all wired; /dashboard guarded server-side + proxy.ts
Files touched: lib/supabase/client.ts, lib/supabase/server.ts, app/(auth)/layout.tsx, app/(auth)/login/page.tsx, app/(auth)/signup/page.tsx, app/auth/callback/route.ts, app/dashboard/page.tsx, app/dashboard/logout-button.tsx, proxy.ts
MUST constraints touched: none (auth is pre-product)
Errors encountered: none
Blockers: none
Next ship: Ship 4 (Day 12) - Business profile (settings page)

## 2026-11-22 - Ship 4: Business profile (settings page) -- IN PROGRESS (code complete, pending deploy)
URL: (pending Vercel deploy)
Commit: (pending)
Acceptance: /settings upserts one businesses row scoped to auth.uid() (RLS); dashboard links to setup/edit profile
Files touched: app/settings/page.tsx, app/settings/business-profile-form.tsx, app/api/business/route.ts, app/dashboard/page.tsx, proxy.ts, PROGRESS.md
MUST constraints touched: none (fields stored; UGX/VAT/PDF logic not exercised yet)
Errors encountered: client-side upsert RLS violation + Server Action "unexpected response" + route-handler "Not authenticated" (refresh race) -- fixed via route handler using getClaims() (no refresh, RLS still enforced)
Blockers: none
Next ship: Ship 5 (Day 15) - BUFFER + Clients CRUD

## 2026-12-07 — Ship 7: Proforma generator — IN PROGRESS
URL: (pending deploy)
Acceptance: `npm run lint` passes and `npm run build` passes. Supabase migration 0004 has not been applied to the hosted project, so saving a proforma and the auth flow still need an end-to-end check there.
Files touched: app/(auth)/login/page.tsx, app/(auth)/signup/page.tsx, app/auth/callback/route.ts, app/api/clients/route.ts, app/api/documents/route.ts, app/clients/*, app/dashboard/page.tsx, app/documents/*, eslint.config.mjs, lib/proforma.ts, supabase/migrations/0004_create_proformas.sql, supabase/README.md
MUST constraints touched: UGX formatting and VAT totals implemented; non-fiscal watermark and verbatim disclaimer included in printable output; numbering uses transactional per-business/year counters. Money-path tests not added or run in this task.
Errors encountered: initial project-wide lint included vanilla files in Second; excluded that reference folder. First build reported a joined-customer type mismatch; corrected and rebuilt successfully.
Blockers: apply `supabase/migrations/0004_create_proformas.sql` in the connected Supabase SQL Editor, then test sign-up/login and save a proforma against the hosted project.
Next ship: Run the hosted acceptance flow after applying migration 0004; deploy once verified.

## 2026-12-07 — Company auth roles and persistent sessions — IN PROGRESS
URL: (pending deploy)
Acceptance: `npm run lint` and `npm run build` pass. Read-only Supabase checks return HTTP 200 for `business_members`, `business_invites`, `document_number_counters`, and the proforma vehicle columns; an unauthenticated invalid invite attempt is rejected. Hosted signup, worker acceptance/access, and session persistence still need a browser check.
Files touched: app/(auth)/signup/page.tsx, app/admin/workers/*, app/api/admin/*, app/api/invitations/accept/route.ts, app/auth/accept-invite/page.tsx, app/api/business/route.ts, app/api/clients/route.ts, app/api/documents/route.ts, app/clients/page.tsx, app/dashboard/page.tsx, app/documents/*, app/settings/page.tsx, lib/business.ts, lib/supabase/client.ts, proxy.ts, supabase/migrations/0005_company_roles_and_invites.sql, supabase/README.md
MUST constraints touched: company scoping uses RLS membership; owner registration creates an admin membership; worker invite codes are hashed, single-use, and expire after 7 days. Sessions use persistent 400-day cookies and automatic refresh.
Errors encountered: lint flagged two render-time state effects; removed them. Final `npm run lint` and `npm run build` both pass.
Blockers: hosted admin signup, shared worker link, worker access/removal, and session persistence still need an end-to-end browser check.
Next ship: Verify the hosted company-admin/worker acceptance flow and session persistence; deploy once verified.

## 2026-12-07 — Login latency before deployment — LOCAL CHECK COMPLETE
URL: http://localhost:3000/login
Acceptance: local login page returns HTTP 200 in about 0.31 seconds; Supabase auth health returns HTTP 200 in about 0.97 seconds. `npm run lint` and `npm run build` pass. Credential-based sign-in was not exercised in this check.
Files touched: app/(auth)/login/page.tsx, app/(auth)/signup/page.tsx, app/dashboard/logout-button.tsx, app/dashboard/page.tsx, app/settings/page.tsx, app/clients/page.tsx, app/documents/new/page.tsx, app/documents/[id]/page.tsx, app/admin/workers/page.tsx, lib/business.ts
MUST constraints touched: session cookies persist and refresh; login navigates once and authenticated pages avoid duplicate remote auth lookups.
Errors encountered: none.
Blockers: measure sign-in through the browser with the user’s account; Supabase network health alone does not time credential login.
Next ship: Have the user try sign-in on localhost and report whether the delay remains; only deploy after confirmation.

## 2026-12-08 — Local MVP recovery — IN PROGRESS
URL: http://localhost:3000 (local development server is running)
Acceptance: direct Next.js production build passes; direct ESLint passes; `git diff --check` passes. Read-only requests using the configured server key returned HTTP 200 for businesses, clients, items, documents (including vehicle fields), document_lines, business_members, business_invites, and document_number_counters. Dashboard and settings returned HTTP 200; dashboard shows first-use business setup, and clients/new-proforma routes correctly direct to settings until a business is configured. No app data was created or modified.
Files touched: app/dashboard/page.tsx, app/error.tsx, app/settings/business-profile-form.tsx, lib/supabase/client.ts, lib/supabase/server.ts
MUST constraints touched: none; existing proforma totals, numbering, and print output unchanged.
Errors encountered: sandboxed Node/PowerShell could not reach Supabase (`EACCES`); authenticated checks and the app server succeeded with outbound access. `npm run` could not start under this shell due Node `EPERM` resolving `C:\Users\NHM`, so the local Next and ESLint binaries were invoked directly and passed. Stopped the unresponsive Next process tied to the stale port-3000 lock and restarted the project server.
Blockers: first-use business profile needs the user's business details before customer and proforma screens open. Supabase MCP remains linked to unrelated inactive project `iogeoiunolkdulmrzrlh`; no hosted SQL changes were made because the user confirmed migrations were already run.
Next ship: complete the business profile at `/settings`, add a customer, then create and print a proforma.
