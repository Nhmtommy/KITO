# Kito MVP

Kito MVP is a customer-focused version of Kito for a solo business owner to prepare, manage, preview, and share company proforma invoices. It is built with Next.js 16, React, TypeScript, Supabase Auth, PostgreSQL, and Supabase Storage.

The MVP journey is intentionally short: create a business profile, add customers, prepare a numbered proforma, and print or share it. Team, office, and platform-administration screens are not in the primary navigation. Authentication, PostgreSQL row-level security, transactional document numbering, and existing records are retained.

## What the app does

- Keeps business profiles and customer details.
- Creates numbered proformas with vehicle details, line items, VAT, totals, and amount in words.
- Lets users preview a print-ready A4 document, download or print it as a PDF, and share it through WhatsApp.
- Supports proforma history, editing, and pending/confirmed status.
- Stores company logos in Supabase Storage and includes them in document previews.
- Uses Supabase Auth and PostgreSQL row-level security to separate business data.
- Leaves team, office, and platform-admin tools outside the primary navigation while retaining their protected backend capabilities.

## The authorization model

Think of each company as an apartment. A company is a tenant boundary. Offices are rooms within that company.

| Role | What the role can do |
| --- | --- |
| Owner | Manage company profile, billing details, offices, team roles, invitations, all company customers/items/proformas, and company membership. Only the owner can invite or promote managers. |
| Manager | Manage company profile, customers, offices, workers, invitations, and all company proformas. Managers cannot promote or remove another manager. |
| Worker | Read shared company customers and items, add new reusable catalog items while preparing proformas, and create, edit, delete, preview, or share their own pending proformas in their assigned office. Workers cannot see another worker’s proformas, team list, bank details, or company-wide totals. |
| Platform administrator | A separately bootstrapped platform role. Can switch into any company in read-only mode, inspect company and payment records, membership metadata, audit records, and suspend or reactivate companies. It cannot view or recover plaintext passwords. |

Company memberships live in `business_members`; a membership’s role is not derived from a browser value. A worker’s office assignments live in `business_member_offices`. A proforma records both `office_id` and `created_by`. PostgreSQL policies and security-definer RPCs enforce these relationships even if someone skips the app UI and calls Supabase directly.

The company customer and item catalog is shared within one company. Workers can read both and can add reusable items as they type, but cannot create, edit, or remove customer records. Managers can manage customer records and edit or remove catalog items. Bank account and SWIFT details are stored in `business_payment_settings`, which is manager-only. A safe `business_public_payment` view exposes only configured mobile-money instructions to signed-in company members for customer documents.

## How sign-in works

1. A user signs up or signs in at `/signup` or `/login` using Supabase Auth.
2. `proxy.ts` refreshes the Supabase session cookies for Next.js requests.
3. `lib/supabase/server.ts` creates the request-scoped Supabase SSR client. It uses the public anon/publishable key and the signed-in user’s cookies, so RLS applies.
4. A new user saves a company profile. `create_business_for_current_user` creates the company, owner membership, default office, payment settings, and audit entry in one database transaction.
5. Existing company records can be linked only through the claim process described below. An administrator first allowlists the verified owner email in `legacy_business_claims`.
6. Owners and managers invite colleagues from **Team access**. An invitation stores only a SHA-256 token hash, is limited to a verified email, expires after seven days, and can be accepted once.
7. `/forgot-password` sends a Supabase recovery email. Passwords are stored by Supabase as hashes; administrators cannot read them.

`lib/supabase/admin.ts` is server-only and uses `SUPABASE_SECRET_KEY` (or the legacy service-role variable) for Auth administration/invitation emails. Do not use it for company data queries. Normal page and API requests must use `lib/supabase/server.ts` so tenant RLS remains active.

## Main user journeys

### Create and share a proforma

1. Add a customer in **Customers** (a manager action).
2. Choose **New proforma**, select the customer, vehicle, registration, mileage, and line items.
3. The create API validates the request, saves unseen item descriptions to the company item catalog, and calls `create_proforma_for_office`.
4. PostgreSQL calculates the subtotal and optional 18% VAT, allocates a company/year number such as `PI-2026-0001`, and writes the document, ordered lines, activity entry, and audit entry in one transaction.
5. Open the preview to print/download or share the PDF. A company logo and customer-facing mobile-money details are loaded from Supabase.
6. A company owner or manager can mark a pending proforma as confirmed. That status change is recorded in the activity and security audit logs.

The visible document date is its creation date. The schema keeps the historical `valid_until` column for compatibility; creation writes the issue date there. Do not add expiry behavior without changing the user-facing document rules and migration together.

### Add a team member

1. Open **Team access**, choose email, role, and office, then create the invite.
2. Supabase Auth sends an account invitation to a new email when configured. The UI also gives the manager the Kito invitation URL to copy and share, including for existing accounts.
3. The recipient signs in with the exact invited email and accepts the invitation. The database verifies the email, token hash, expiry, and unused state before creating membership and office assignment.
4. An owner can promote a worker to manager or remove a member. A manager can manage workers but cannot elevate or remove managers. Changes create audit records.

## Project structure

```text
app/
  api/                       Request handlers for proformas, customers, profiles, auth, teams, and platform admin
  auth/                      Supabase email callback
  components/                Shared navigation, theme, command/search, PWA, and workspace controls
  documents/                 Proforma list, forms, A4 preview, edit, PDF, and WhatsApp actions
  clients/                   Company customer list and manager CRUD
  settings/                  Company profile, logo, and mobile-money configuration
  team/                      Office, invitation, role, and membership management
  platform-admin/            Restricted platform company and account overview
  login/, signup/            Supabase Auth screens
  claim-company/             Secure claim flow for a pre-authorized legacy company
lib/
  business.ts                Authenticated user, current company, office, and role helpers
  proforma.ts                Document display and money helpers
  proforma-items.ts          Resolves saved catalog items and stores new descriptions
  supabase/server.ts         Cookie-based SSR Supabase client (normal server requests)
  supabase/client.ts         Browser Supabase client (sign-in and account flows)
  supabase/admin.ts          Server-only Supabase Auth administration client
proxy.ts                     Refreshes Supabase SSR auth cookies on requests
supabase/migrations/         Ordered schema, RLS, and database-function changes
public/                      Logos, PWA icons, and static browser assets
```

### Important routes

| Route | Purpose |
| --- | --- |
| `/dashboard` | Overview of the signed-in user’s visible proformas and customers |
| `/documents` | Pending/confirmed proforma search and lists |
| `/documents/new` | Create a proforma |
| `/documents/[id]` | Preview, print/download, share, confirm, edit, or delete as allowed |
| `/clients` | Shared company customer list; edits are manager-only |
| `/settings` | Create a company or update company details, mobile-money codes, and logo |
| `/team` | Manager and owner team, office, and invitation controls |
| `/platform-admin` | Platform administrator company and account overview |
| `/claim-company` | Link a pre-authorized existing company to its verified owner |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Authentication and recovery |

## API boundaries

App route handlers live under `app/api` and use the cookie-authenticated server client. Key endpoints include:

- `POST /api/documents`: create a company/office-scoped proforma.
- `PATCH|DELETE /api/documents/[id]`: update or remove a proforma after authorization checks.
- `POST /api/documents/[id]/confirm`: manager-only confirmation.
- `POST /api/business`: update the current company or create a new owner company through an RPC.
- `POST|DELETE /api/business/logo`: manager-only logo upload/removal; Storage policies scope files to the company folder.
- `POST /api/team/invitations`, `POST /api/team/invitations/accept`: issue and accept one-use invitations.
- `PATCH|DELETE /api/team/members/[userId]`: role, office, and membership changes through audited database functions.
- `POST /api/workspace/select`: validates company/office membership before setting secure active-workspace cookies.
- `PATCH /api/platform-admin/businesses/[id]/suspension`: platform-admin-only company suspension.

The browser-supplied company or office ID is never sufficient proof of access. Routes derive the user from Supabase Auth, and database functions/policies independently verify company, office, and role.

## Database model

| Table/view | Responsibility |
| --- | --- |
| `businesses` | Company identity, contact details, currency/VAT defaults, and logo URL. Payment secrets are separated. |
| `business_members` | A user’s role in a company: owner, manager, or worker. |
| `business_offices` | Offices under a company. |
| `business_member_offices` | Which office(s) a company member can access. The current management UI assigns one office per member. |
| `business_invites` | Hashed, expiring, one-use invitation tokens and invited email/role/office. |
| `legacy_business_claims` | Server-managed email allowlist for claiming a company created before Auth. Not readable by clients. |
| `platform_admins` | Server-managed list of platform administrators. Bootstrap manually with SQL. |
| `clients` | Shared company customers. Managers write; company members read. |
| `items` | Shared reusable parts/services catalog. Members read/add; managers update/delete. |
| `documents` | Numbered proformas, status, company, office, creator, customer, and monetary totals. |
| `document_lines` | Ordered proforma lines. Access inherits from the parent document. |
| `document_number_counters` | Atomic numbering sequence per company and year. |
| `activity_log` | Proforma history such as creation, edit, and confirmation. |
| `business_payment_settings` | Private mobile-money and bank settings; manager-only table. |
| `business_public_payment` | Member-scoped view exposing mobile-money codes for proforma documents. |
| `security_audit_log` | Security-sensitive actions, role/invite changes, claims, suspension, and proforma mutations. |

`doc_status` is a PostgreSQL enum with existing values such as `draft`, `sent`, `viewed`, and `accepted`; the UI uses the business terms **pending** and **confirmed**. Avoid renaming enum labels without a coordinated migration.

## Local setup

Requirements: Node.js supported by Next.js 16, npm, and a Supabase project. Run the commands from this `my-app-mvp` directory.

1. Copy `.env.example` to `.env.local`.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and either `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Set the server-only `SUPABASE_SECRET_KEY` for Supabase Auth invitation administration. Older projects can use `SUPABASE_SERVICE_ROLE_KEY` instead.
4. Install dependencies with `npm install`.
5. Apply the numbered migrations in order through `0015_workers_can_create_customers.sql`.
6. In Supabase Auth URL configuration, set the local site URL and add the local and production `/auth/callback` URLs to the redirect allowlist. Enable email confirmation in production and configure email templates/provider for signup, invitation, and recovery messages.
7. Run `npm run dev` and open the local address printed by Next.js.

Never add a secret key to a `NEXT_PUBLIC_` variable, browser code, screenshots, or source control. `.env.local` is not a source file.

## Database migration and existing data

Apply migrations `0001` through `0009` if they are missing, then apply `0010` through `0015` in order. These migrations keep existing companies, customers, items, documents, lines, and history. Existing documents receive the company’s default **Main office**. Their creator is deliberately left unknown, so workers do not inherit access to old company-wide documents; owners/managers retain access. Migration `0014` revokes older duplicate pending invitations, enforces one unresolved invite per company/email, requires verified email for company creation and invitation acceptance, and makes member access changes atomic.

After the migrations, an administrator must authorize the existing company owner before they can claim the old company. In the Supabase SQL editor, replace the placeholders with the existing company UUID and the owner’s verified Auth email:

```sql
insert into public.legacy_business_claims (business_id, allowed_email)
values ('<existing-company-uuid>', lower('<verified-owner-email>'));
```

The owner creates/confirms their Kito account using that email and visits `/claim-company`. Claiming is atomic and one-time. Do not authorize a guessed email. If the company was already owned by a Supabase Auth user, migration `0005` already created the membership; that user can sign in without this claim process.

For a fresh installation, no claim seed is needed. The first company created by a signed-in user is owned by that account.

### Bootstrap the first platform administrator

Create and verify the administrator account through normal signup. Then add its Auth user ID using a trusted SQL editor session:

```sql
insert into public.platform_admins (user_id)
select id from auth.users where lower(email) = lower('<platform-admin-email>');
```

Only trusted project administrators should change `platform_admins` or `legacy_business_claims`. A platform administrator can inspect account emails and metadata, but Supabase never exposes a user’s plaintext password. Use the recovery flow to help a user regain access.

## Useful development commands

```bash
npm run dev       # Start local Next.js development
npm run build     # Build the production app
npm run start     # Serve the production build
npm run lint      # Run ESLint
```

## Security notes for contributors

- Do not use `createAdminClient()` for customer, item, company, proforma, or payment queries. It bypasses RLS.
- Do not trust a role, company ID, office ID, or creator ID supplied by the browser.
- Keep privileged mutations in an RLS-protected operation or a `SECURITY DEFINER` SQL function with explicit user, role, tenant, and office checks.
- New tables containing company data need RLS enabled and explicit policies. Child records should authorize through their parent proforma.
- Keep `search_path` fixed on security-definer functions and revoke execute from `public`/`anon` unless a function is intentionally safe for them.
- Never log passwords, access tokens, raw invitation tokens, or secret keys. Invitation rows store only token hashes.
- Audit role, office, invitation, claim, company suspension, and proforma mutation actions.
- Add SQL migrations instead of editing already-applied migrations. Do not run `supabase/RUN_ALL_ship2.sql` on data you need: it is a historical reset script and can drop data.

## Post-migration security verification

After applying migrations `0010` through `0014` in a non-production Supabase project, verify with separate Auth accounts for a platform admin, owner, manager, and two workers in different offices. Do not use the service-role key for these checks; it bypasses RLS.

1. Sign up as an owner, create a company, add two offices, and create customers and proformas. Confirm the owner sees company-wide records and can manage members.
2. Invite a manager and workers to different offices. Accept one invite using a different email and confirm the invitation is rejected. Reuse an accepted or revoked token and confirm it is rejected.
3. Start from a shared Kito invite while signed out, switch from login to signup, confirm the new account, and verify the callback returns to that invitation. Create a replacement invite for the same company/email and confirm the old link fails while only the newest one appears as pending.
4. As worker A, query the company’s documents and confirm only their own documents from their assigned office are returned. Try another worker’s document UUID in the preview, edit, delete, and confirmation endpoints; access should be denied. Worker A can still add an item description to the shared catalog.
5. As a manager, confirm the company’s documents are visible, bank fields are readable, and a worker cannot read those fields. Confirm only an owner can promote or remove managers. Submit a member role-and-office change that fails validation and confirm neither field changed.
6. Attempt direct `INSERT`, `UPDATE`, or `DELETE` against `documents`, `document_lines`, `activity_log`, and `business_payment_settings` with an authenticated user. Direct writes should be denied; the authorized RPC flows should still work.
7. Upload a logo as a manager, attempt an upload under another company’s Storage folder, then remove the manager’s own logo. Only the correctly scoped upload/removal should succeed.
8. As the platform admin, suspend a company and confirm its members lose access immediately; reactivate it and confirm access returns. Inspect the security audit for invite, role, office, claim, logo, proforma, and suspension events.
9. Bootstrap a test legacy claim for a verified email. Confirm another email cannot claim it, the allowlisted account can claim once, and existing company documents remain available to managers after the claim.

The repository build and ESLint checks validate the application code, but they cannot prove a remote Supabase project has applied these SQL migrations or that its Auth email templates and storage policies match. Run the checks above against the target project before opening registration or team invitations to real users.

## Common troubleshooting

| Symptom | Check |
| --- | --- |
| Redirected to login | Confirm the user completed signup/email confirmation and that `proxy.ts` is running. |
| Company appears empty | Check `business_members`, active company/office cookies, and that the company is not suspended. |
| Existing business cannot be claimed | Verify the UUID and exact verified email in `legacy_business_claims`; ensure it is unclaimed and has no membership already. |
| Invitation email does not arrive | Check Auth email provider/templates and `SUPABASE_SECRET_KEY`; copy/share the one-use Kito invitation URL from Team access. |
| Worker cannot open another proforma | This is expected unless they created it in an assigned office. A company owner/manager can access all company proformas. |
| Logo upload fails | Check migration `0007` and `0011`, `business-logos` bucket, image type/size, and manager role. |
| Proforma numbering fails | Check that migrations `0003` and `0004` onward created the counter table and current RPC signature. |

