# Kito Proforma Workspace

Kito is a web app for a small business to keep customer details, prepare UGX proforma invoices, calculate optional VAT, and print or share a customer-ready estimate. This guide describes the code that is in this repository today. It is written for someone new to the project and to web development.

> **Development and security:** The current app is a single local workspace with no working sign-in. Its server connects to Supabase with `SUPABASE_SERVICE_ROLE_KEY`, a powerful key that bypasses database row-level security. Keep it private and run this app only in a trusted local development environment. The code currently reports the local workspace as enabled unconditionally; it does **not** enforce the older documentation's claim that production is blocked. Do not deploy this version or expose it to other people until authentication, access control, and a production-safe server setup are implemented and reviewed.

## Contents

- [What the app does](#what-the-app-does)
- [Technology and project layout](#technology-and-project-layout)
- [Run it on your computer](#run-it-on-your-computer)
- [Install Kito as an app](#install-kito-as-an-app)
- [How the app works](#how-the-app-works)
- [Data model](#data-model)
- [Routes and API](#routes-and-api)
- [Money, VAT, numbering, and the printed document](#money-vat-numbering-and-the-printed-document)
- [Supabase setup and database changes](#supabase-setup-and-database-changes)
- [Where to make changes](#where-to-make-changes)
- [Troubleshooting](#troubleshooting)
- [Current limits and project history](#current-limits-and-project-history)

## What the app does

The main path through Kito is:

1. Set up a business profile.
2. Save a customer.
3. Start a proforma and choose the customer.
4. Add parts or services, either from saved items or as custom lines.
5. Choose whether to include 18% VAT.
6. Save the document, review it, then print it or share the generated PDF through the device share menu.

The business profile also supports a PNG, JPG, or WebP logo up to 2 MB. Choose the image and click **Upload logo**; saving profile details alone does not upload the file. The logo is stored in Supabase Storage and shown in the business profile and proforma preview.

The overview summarizes the workspace and provides a workspace insight. The Proformas page contains recent and all saved proformas. A printed proforma is clearly marked **NON-FISCAL** and includes a disclaimer. It is an estimate, not a tax invoice or fiscal receipt.

The interface includes a product picker, a date picker, a command palette, a responsive navigation shell, and an A4 document preview. The current customer screen creates and lists customers; editing and deleting customers are not implemented in that screen.

## Technology and project layout

- **Next.js 16 App Router** serves pages and API routes. A route is usually a folder under `app/` containing `page.tsx`; API endpoints use `route.ts`.
- **React 19** builds the interactive interface. Files with `"use client"` run interactive code in the browser. Most page files are server-rendered and load data before showing the page.
- **TypeScript** checks the shape of data and code while developing.
- **Tailwind CSS 4** styles the UI; shared theme and print rules are in `app/globals.css`.
- **next-themes** applies the selected light or dark theme before the page is shown. The header toggle saves the choice in the browser; the initial setting follows the operating system until the user picks a theme.
- **Supabase (Postgres)** stores businesses, customers, saved items, documents, and their lines. The browser client helper exists, but the active local workspace uses the server helper.
- **SQL migrations** create and evolve the schema and database functions. Proforma creation and numbering are handled in Postgres so they can happen together in one transaction.
- **Progressive Web App support** provides an installable manifest, device icons, a service worker, and an offline connection message. The service worker caches static app assets and does not cache workspace data.
- **html2canvas and jsPDF** create a PDF of the proforma preview for file sharing on supported devices. Printing remains available through the browser print dialog.

### Main folders and files

```text
my-app/
├── app/
│   ├── page.tsx                     # Sends the home route to /dashboard
│   ├── dashboard/page.tsx           # Workspace metrics and insight
│   ├── clients/                     # Customer list and add-customer form
│   ├── settings/                    # Business profile form
│   ├── documents/page.tsx           # Recent and all saved proformas
│   ├── documents/new/               # Proforma form
│   ├── documents/[id]/              # Saved proforma preview and print/share controls
│   ├── components/                  # Shared navigation and form controls
│   └── api/                         # Server endpoints for business, customers, documents
├── lib/
│   ├── business.ts                  # Selects the active business workspace
│   ├── proforma.ts                  # Shared UGX formatting, VAT, disclaimer
│   └── supabase/                    # Browser and server Supabase clients
├── supabase/
│   ├── migrations/                  # Ordered database schema and function changes
│   └── RUN_ALL_ship2.sql            # Historical destructive bootstrap; avoid on real data
├── Second/                          # Older standalone Express + SQLite invoice prototype
├── public/                          # Static images, PWA icons, offline page, service worker
├── .env.example                     # Names of local environment variables
└── package.json                     # Dependencies and npm commands
```

`Second/` is a separate, older application. It is not imported by the Next.js app. It uses Express and SQLite and has its own invoice UI and API. Treat it as a historical prototype; the rest of this guide focuses on the active Next.js app.

## Run it on your computer

### Install Kito as an app

Kito is an installable Progressive Web App (PWA). Host it over HTTPS, open it in a supported browser, then choose **Install Kito** from the download button in the header or use the browser’s install option. On iPhone or iPad, open Kito in Safari, tap **Share**, then select **Add to Home Screen**.

The app shell, icons, and offline message are cached. Creating, opening, and sharing proformas still needs an internet connection because business data lives in Supabase. The service worker intentionally does not save workspace pages or customer data for offline use.

### Prerequisites

- Node.js (the project was previously developed with Node 22).
- npm, included with Node.js.
- A Supabase project and its project URL and service-role key.

### Configure environment variables

From the `my-app` folder, copy `.env.example` to `.env.local` and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_private_service_role_key
KITO_NO_AUTH_MODE=true
KITO_WORKSPACE_BUSINESS_ID=
```

`KITO_WORKSPACE_BUSINESS_ID` is optional. If supplied, it selects that business UUID. Otherwise, the app selects the earliest business in the database. Although `.env.example` contains `KITO_NO_AUTH_MODE`, the current code does not read that flag; `isLocalWorkspaceEnabled()` always returns `true`.

The key name starts with `SUPABASE_`, not `NEXT_PUBLIC_`, so Next.js does not intentionally bundle it into browser JavaScript. Do not paste the key into code, commit `.env.local`, or share it. `.gitignore` excludes local env files.

### Install, prepare the database, and start

Open PowerShell or a terminal in `my-app`:

```powershell
npm install
```

In the Supabase Dashboard, open **SQL Editor** and run the migrations in order if they have not already been applied:

```text
supabase/migrations/0001_init_schema.sql
supabase/migrations/0002_rls_policies.sql
supabase/migrations/0003_next_document_number.sql
supabase/migrations/0004_create_proformas.sql
supabase/migrations/0005_company_roles_and_invites.sql
supabase/migrations/0006_local_workspace_proformas.sql
supabase/migrations/0007_business_logos.sql
supabase/migrations/0008_manage_proformas.sql
supabase/migrations/0009_confirm_proformas.sql
```

Migration 0007 creates the `business-logos` Storage bucket. The bucket serves logo files through public URLs so a customer's printed proforma can display the image without a signed-in session. Treat uploaded company logos as public assets. Uploading and profile changes are handled by server API routes.

Migration 0008 adds transactional proforma editing and deletion. Apply it after 0007 before using those actions; deleting a proforma also deletes its line items and activity history.
Migration 0009 adds the pending-to-confirmed status transition. Apply it after 0008 before using the confirmation action.

Then start the local server:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Stop the server with `Ctrl+C`.

On an empty database, open **Business profile** first and save the required business name, address, and phone. Then add a customer and create a proforma. Data is saved in Supabase, so stopping the local web server does not erase it.

### Available commands

- `npm run dev` — run the local development server at `127.0.0.1:3000`.
- `npm run build` — create a production build. This checks compilation; it does not make the current app safe to deploy.
- `npm start` — serve a built app. Do not expose the current no-login app this way.
- `npm run lint` — run ESLint.

There is no test script or test suite configured in `package.json` at the time this guide was written.

## How the app works

### 1. A page loads on the server

For example, `app/dashboard/page.tsx` creates the server Supabase client, asks `lib/business.ts` which business is active, and reads that business's recent documents and customers. It passes the results into React to render the page. This keeps database queries and the service key on the server.

### 2. The user interacts with a client component

Forms such as `app/clients/clients-manager.tsx` and `app/documents/new/proforma-form.tsx` start with `"use client"`. This directive tells Next.js that the component needs browser features such as state, input events, and navigation. The form sends JSON to an API route using `fetch`.

### 3. An API route validates and saves data

Files under `app/api/` are server endpoints. For example, `POST /api/documents` checks the basic request shape, gets the selected workspace, and calls the Supabase `create_proforma` database function. The function validates customer and line data, calculates amounts, assigns a number, and inserts the document, lines, and activity entry in a transaction.

### 4. The saved document is previewed

After the API returns the new document ID, the form navigates to `/documents/{id}`. The server page loads the document with its customer and lines, then renders an A4-sized HTML preview. The print button calls `window.print()`; print-specific CSS hides app navigation and formats the document for paper or PDF.

### Server and browser Supabase clients

- `lib/supabase/server.ts` is marked `server-only`. It uses `SUPABASE_SERVICE_ROLE_KEY` and disables session persistence. This client bypasses row-level security, so every query and route must be treated as highly privileged.
- `lib/supabase/client.ts` expects `NEXT_PUBLIC_SUPABASE_ANON_KEY`, but that variable is not in the current `.env.example` and this helper is not used by the current app pages. The production/user authentication path is unfinished.
- `lib/business.ts` selects the workspace. Local mode uses an explicitly configured business ID or the earliest-created business. The non-local branch contains membership-based access code, but the current `isLocalWorkspaceEnabled()` implementation always selects local mode.

## Data model

The database is relational: records link to each other using UUID identifiers and foreign keys.

| Table | Purpose | Important relationship or fields |
| --- | --- | --- |
| `businesses` | The business identity and settings printed on proformas | Holds contact, TIN, default currency/VAT, mobile-money, and bank details. `user_id` can be null for the local workspace. |
| `clients` | Saved customers | Each customer belongs to a business through `business_id`. |
| `items` | Saved parts, products, or services | Each item belongs to a business and has a description, price, optional unit and HS code. The UI calls these saved products. |
| `documents` | Proforma header and calculated totals | Links to a business and customer; includes number, status, VAT, dates, totals, and optional vehicle fields. |
| `document_lines` | The individual rows on a proforma | Each line belongs to a document; can optionally point to a saved item. Custom lines are also supported. |
| `activity_log` | Document events | Stores entries such as document creation. The original RLS migration allows inserts and reads but defines no update/delete policy. |
| `business_members` | Authenticated company membership | Added for the planned signed-in/team model; not the active local access mechanism. |
| `business_invites` | One-use worker invitations | Added for the planned team model; invite UI and auth flow are not active in this app. |
| `document_number_counters` | Per-business, per-year numbering counter | Updated by the proforma database function. |

Some schema columns and enum values support planned features beyond the current UI, such as foreign currencies, document statuses, fiscal conversion fields, and business invitations. Their presence in the database does not mean those features are implemented.

## Routes and API

### Pages

| URL | What it shows |
| --- | --- |
| `/` | Redirects to `/dashboard`. |
| `/dashboard` | Workspace connection/setup state, summary metrics, and workspace insight. |
| `/documents` | Recent and all saved proformas. |
| `/clients` | Customer list and add-customer dialog. |
| `/settings` | Business name, TIN, contact details, and mobile-money codes. |
| `/documents/new` | New proforma form with customer, validity, optional vehicle details, line items, VAT, and notes. |
| `/documents/{id}` | Saved proforma preview with edit, delete, PDF share, and print actions. |
| `/documents/{id}/edit` | Edit the saved customer, terms, line items, VAT setting, and notes. |
| `/login`, `/signup` | Currently redirect to `/dashboard`; these are not authentication screens. |

### API endpoints

| Method and path | Purpose |
| --- | --- |
| `POST /api/business` | Creates the local business row if one is not selected, or updates the selected business profile. Name, address, and phone are required. |
| `POST /api/business/logo` | Validates and uploads a PNG, JPG, or WebP logo (maximum 2 MB) to Supabase Storage, updates `businesses.logo_url`, and removes the previous stored logo when possible. |
| `DELETE /api/business/logo` | Clears `businesses.logo_url` and deletes the business's stored logo when possible. Existing proforma previews use the current business profile, so they stop showing the logo too; saved proforma data is not deleted. |
| `POST /api/clients` | Adds a customer to the active business. The customer name is required. |
| `POST /api/documents` | Checks the request fields and delegates atomic proforma creation to the `create_proforma` SQL function. |
| `PATCH /api/documents/{id}` | Atomically updates a proforma and replaces its lines while preserving its number and status. |
| `DELETE /api/documents/{id}` | Permanently deletes a proforma, its line items, and its activity history after user confirmation. |

The endpoints currently accept requests without a signed-in user because they use the local server-side service-role client. Do not interpret the database's authenticated-user RLS policies as protection for the running app in this mode.

## Money, VAT, numbering, and the printed document

### UGX formatting and calculations

`lib/proforma.ts` is the shared source for money formatting and VAT calculations:

- `formatMoney(value)` rounds to a whole number and formats UGX with comma grouping and a non-breaking space, for example `UGX 1,500,000`.
- `VAT_RATE` is `0.18` (18%).
- `calculateTotals(lines, vatEnabled)` sums `quantity × unit_price`, rounds the subtotal to two decimal places, calculates VAT when enabled, and returns subtotal, VAT, and total.

The SQL function also calculates totals before inserting the document, so the database—not a browser-supplied total—is the saved source of truth. The current app labels VAT as 18% when enabled and “VAT (exempt/export)” when disabled; users should select VAT appropriately for their circumstances.

### Numbering and transaction

`create_proforma` in migrations 0004–0006 increments a counter for the business and current year and returns numbers like `PI-2026-0001`. It inserts the document, its ordered line rows, and a `created` activity entry in the same database transaction. If the operation fails, Postgres rolls the transaction back. The counter table is keyed by business and year. Migration 0003 also defines an older sequence-based function; the current API calls `create_proforma` instead.

### A4 preview, printing, and WhatsApp

`app/documents/[id]/page.tsx` builds the document from business, customer, document, and line data. It includes the proforma issue date, contact details, optional vehicle and mileage, line totals, VAT, amount in words, payment codes, and notes. It displays the exact disclaimer from `lib/proforma.ts` and a diagonal NON-FISCAL watermark.

The WhatsApp button creates a PDF from the preview and opens the device share menu so the user can choose WhatsApp and send the actual file. Browsers without file sharing download the PDF and open a prefilled WhatsApp message; attach the downloaded file in that chat. Printing is also browser-based; select “Save as PDF” in the print dialog.

## Supabase setup and database changes

The migrations are the source of truth for the database shape. Apply missing migrations in numeric order and keep them in source control. The app calls PostgreSQL RPCs (remote procedure calls) for atomic proforma creation, updates, and deletes; keep their argument names and types aligned with the handlers under `app/api/documents/`.

`supabase/RUN_ALL_ship2.sql` is a historical convenience script that begins by dropping tables, functions, and enum types before recreating them. **It can delete existing data. Do not run it on a database containing anything you need.** Use the numbered migrations for normal setup. Back up important data before making database changes.

Migration 0002 enables row-level security and adds policies designed for authenticated users. Migrations 0005 and 0006 add membership support and a service-role-compatible local proforma function. Because the current server uses the service role, the app bypasses those row policies; the key must remain server-only and access must not be exposed over a network.

## Where to make changes

| If you want to change… | Start here |
| --- | --- |
| Brand, navigation, shared page layout | `app/components/app-shell.tsx`, `app/globals.css` |
| Light/dark theme toggle and palette | `app/components/theme-toggle.tsx`, `app/layout.tsx`, `app/globals.css` |
| Dashboard metrics or recent proformas | `app/dashboard/page.tsx` |
| Business profile fields | `app/settings/business-profile-form.tsx`, `app/api/business/route.ts`, and matching `businesses` columns |
| Logo upload, storage rules, or logo on the proforma | `app/api/business/logo/route.ts`, `supabase/migrations/0007_business_logos.sql`, and `app/documents/[id]/page.tsx` |
| Customer fields and form | `app/clients/clients-manager.tsx`, `app/api/clients/route.ts`, and the `clients` table |
| New proforma inputs or behavior | `app/documents/new/proforma-form.tsx` and `app/documents/new/page.tsx` |
| Edit a saved proforma | `app/documents/[id]/edit/page.tsx` and `app/documents/new/proforma-form.tsx` |
| Create, update, or delete a proforma | `app/api/documents/` route handlers and RPC functions in migrations 0004–0008 |
| Document preview and printed layout | `app/documents/[id]/page.tsx`, `app/documents/a4-preview.tsx`, `app/documents/[id]/print-button.tsx`, and print rules in `app/globals.css` |
| Currency, VAT, disclaimer text | `lib/proforma.ts` (keep browser totals and printed copy consistent) |
| Active business selection | `lib/business.ts` |
| Supabase connection | `lib/supabase/server.ts`, `.env.local`, `.env.example` |
| Database schema or constraints | Add a new numbered SQL migration under `supabase/migrations/` |

Small UI controls such as `DatePicker`, `OptionPicker`, and `CommandPalette` live in `app/components/`. `app/loading.tsx` and `app/error.tsx` provide shared loading and error states.

## Troubleshooting

### “The workspace needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY”

Check that `.env.local` is in `my-app`, that both values are present and belong to the same Supabase project, then stop and restart `npm run dev`. Next.js reads environment variables when the server starts.

### The dashboard says it cannot connect

Check your internet connection, Supabase project URL, service-role key, and that the project is active. Review the terminal running Next.js for the underlying server error. Do not paste secrets into issue reports or chat.

### “Could not find the function create_proforma”

The database migrations are missing or out of date. Apply migrations 0001 through 0006, then retry. Make sure the function name and signature are visible in Supabase.

### Business/customer rows do not appear

Confirm the app is connected to the expected Supabase project. If `KITO_WORKSPACE_BUSINESS_ID` is set, make sure it is a real business UUID in that project. If it is blank, the app uses the oldest business row.

### Print preview is clipped or too small

Use the preview's “Zoom to read” control for on-screen inspection. Use the browser print dialog for the actual page and select A4 paper / Save as PDF. Browser print settings can affect margins and background colors.

## Current limits and project history

The repository contains planning documents from an earlier SaaS roadmap. Those documents described account signup, authentication, team invites, emailed/public sharing, products management, PDF generation, deployment rules, and future billing/fiscal features. The active code does not currently implement most of that roadmap. In particular:

- Authentication pages are redirects, and the active workspace does not require login.
- There is no product-management page, although the database has an `items` table and the proforma form can select saved items if rows exist.
- There is no edit/delete customer UI, document status workflow, public share page, email sender, or generated PDF service.
- The WhatsApp action creates a text-only prefilled message.
- No automated tests are configured in the package scripts.
- `Second/` is a separate older Express/SQLite application and has no integration with this Next.js app.
- Older docs list historical deployment and progress claims. Verify the current code and database directly before relying on any deployment, security, or completion claim.

The remaining Markdown file is this README. It replaces the old roadmap, progress log, duplicated agent notes, and database quick-start note with a single guide that reflects the repository's present state.
