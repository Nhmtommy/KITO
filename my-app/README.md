# Kito

Kito is a web workspace for creating and managing business proformas. It serves Ugandan workshop workflows in particular, with UGX formatting, vehicle information, optional VAT, customer records and printable A4 PDFs.

## Contents

- [Getting started](#getting-started)
- [Using the app](#using-the-app)
- [Architecture](#architecture)
- [Routes and request handlers](#routes-and-request-handlers)
- [Documents and PDFs](#documents-and-pdfs)
- [Data model and migrations](#data-model-and-migrations)
- [Source map](#source-map)
- [Interface and PWA](#interface-and-pwa)
- [Development and deployment](#development-and-deployment)
- [Verification and troubleshooting](#verification-and-troubleshooting)
- [Separate prototype](#separate-prototype)

## Getting started

The main application is the Next.js project in this directory. It uses React, TypeScript, Tailwind CSS, Supabase and PostgreSQL. PDF files are generated with jsPDF.

1. Install Node.js 20.9 or newer and npm. The installed Next.js package declares this minimum.
2. From this directory, run `npm ci` to install the locked dependencies.
3. Obtain the environment configuration for your intended Supabase project from the project maintainer. Put local configuration in `.env.local`. This file is not tracked by Git.
4. Use a Supabase project with the repository migrations applied in order. Coordinate database changes with the project maintainer.
5. Run `npm run dev` and open the address printed by Next.js.

The landing page is at `/`. The workspace overview is at `/dashboard`. The local development server is bound to 127.0.0.1 by the npm script.

## Using the app

### First visit

- The landing page introduces Kito and links to sign-in.
- Use the sign-up or sign-in screen to enter the workspace. Account recovery has its own screens.
- Set up the business profile with the company name, address, contact information and optional logo and mobile-money details.
- Open Customers and choose New customer. The name is required; contact details, address and TIN can also be recorded.

### Create a proforma

1. Choose New proforma from the workspace.
2. Select a saved customer and enter vehicle, registration and mileage if relevant.
3. Add item or service lines. Select a saved product, use the suggested workshop catalog, or type a custom description.
4. Enter quantity and unit price. An HS code can be included. Add or remove lines as needed.
5. Set the VAT option and optional notes. The form shows a running summary.
6. Save the document and open its preview. Use Download PDF or the print control. The print control opens the generated PDF in a browser tab for printing.

New item descriptions can be saved to the company catalog during document creation. Removing a customer linked to saved documents may be blocked until those documents are handled.

### Find and manage documents

- Overview shows document and customer counts, recent documents and the combined value of the latest six documents.
- Proformas lists pending, confirmed and all documents. Search by date range, customer, vehicle registration or total range.
- Open a document to view the A4 preview. Available actions depend on the document and the current workspace role.
- Eligible pending documents can be edited or deleted. Managers can confirm eligible documents.
- The example at `/documents/example` illustrates a longer, two-page document using fictional data. It is not saved to the workspace.

### Team and business pages

Business profile contains company information and logo controls. Team access provides office, invitation and membership controls for eligible users. The platform administration page provides a company overview and suspension controls for platform administrators. The workspace selector changes the active workspace or office where available.

## Architecture

- **App Router** maps folders under `app/` to pages and request handlers. Pages generally load data on the server, then pass initial values to interactive client components.
- **Client components** manage form state, navigation, filters, dialogs, theme selection and browser interactions. Changes are submitted to handlers under `app/api/`.
- **Supabase** supplies the hosted database, account service and logo storage. Application data is organized around businesses, offices, members, customers and documents.
- **Shared modules** in `lib/` contain workspace helpers, document calculations, item handling and PDF generation.
- **PDF generation** runs through a server action invoked by the download and print controls. The browser supplies a converted logo image when available and receives PDF bytes encoded as base64.
- **Styling** uses Tailwind utilities and shared tokens in `app/globals.css`. The root layout supplies theme and PWA integration.

A typical document flow starts in the form, submits JSON to a document handler, saves data through Supabase, and navigates to the document preview. Downloading or printing invokes the PDF generator using the document data.

## Routes and request handlers

### Pages

| Path | Purpose |
| --- | --- |
| `/` | Public landing page |
| `/login`, `/signup` | Account entry screens |
| `/forgot-password`, `/reset-password` | Account recovery screens |
| `/dashboard` | Workspace overview and recent activity |
| `/documents` | Search and browse proformas by status |
| `/documents/new` | New proforma form |
| `/documents/[id]` | Document preview and available actions |
| `/documents/[id]/edit` | Edit an eligible document |
| `/documents/example` | Fictional multi-page layout example |
| `/clients` | Saved customers and customer creation |
| `/settings` | Business profile and payment details |
| `/team` | Team, office and invitation controls |
| `/invitations/[token]` | Invitation acceptance screen |
| `/claim-company` | Existing company claim screen |
| `/platform-admin` | Platform company management |

### Application handlers

The following paths live under `app/api/`. The corresponding `route.ts` files implement the methods shown. Form components call these routes and display the returned result or error.

| Method and path | Purpose |
| --- | --- |
| POST `/api/business` | Save business profile information |
| POST, DELETE `/api/business/logo` | Upload or remove a logo |
| POST `/api/business/claim` | Submit an existing business claim |
| POST `/api/clients` | Create a customer |
| DELETE `/api/clients/[id]` | Remove a customer when permitted |
| POST `/api/documents` | Create a proforma |
| PATCH, DELETE `/api/documents/[id]` | Update or delete a proforma |
| POST `/api/documents/[id]/confirm` | Confirm a proforma |
| POST `/api/team/offices` | Add an office |
| POST `/api/team/invitations` | Create an invitation |
| POST `/api/team/invitations/accept` | Accept an invitation |
| DELETE `/api/team/invitations/[id]` | Revoke a pending invitation |
| PATCH, DELETE `/api/team/members/[userId]` | Change or remove membership |
| POST `/api/workspace/select` | Select a workspace and office |
| PATCH `/api/platform-admin/businesses/[id]/suspension` | Change company suspension state |
| POST `/api/auth/logout` | End the current session |

The account callback lives at `/auth/callback`, outside `/api`. PDF generation uses `app/documents/[id]/pdf-action.ts` rather than a public PDF route.

## Documents and PDFs

### Fields and calculations

The form passes a customer ID, vehicle, registration number, mileage, notes, VAT selection and ordered lines. Each line contains a description, quantity, unit price and optional catalog reference and HS code.

`lib/proforma.ts` provides the shared display helpers. `calculateTotals` multiplies quantities by prices, rounds the subtotal to two decimal places and applies 18% VAT when enabled. `formatMoney` displays rounded UGX amounts. `amountInWordsUGX` converts a nonnegative rounded amount to words. Database-generated document numbers and stored totals are used when viewing saved documents.

Pending display status groups draft, sent and viewed. Confirmed display status groups accepted and converted. Keep the display mapping and list filters consistent when adding statuses.

### Preview and PDF

- `app/documents/[id]/page.tsx` renders the HTML preview, including business header, customer and vehicle details, lines, totals, words and signature.
- `app/documents/a4-preview.tsx` scales the A4 canvas to fit narrow screens and offers a zoom toggle.
- `lib/proforma-pdf.ts` draws a separate A4 PDF with jsPDF. It wraps long text, repeats table headings on continuation pages and reserves the footer for totals, words, payment details and signature.
- The PDF targets approximately 30% of the first page for document details, 50% for the item area and the bottom 20% of the final page for the footer. Long content can expand the relevant area.
- Blank space below the populated item rows is unbordered. The table rows remain bordered.
- `proforma-blob.ts` prepares the PDF for both download and print. The print control opens the PDF viewer, where the browser or device provides printing.
- HTML preview and PDF use separate renderers. Check both when changing layout or typography. The PDF determines actual printed pagination.

## Data model and migrations

The numbered SQL files under `supabase/migrations/` record the database changes in order. A new environment needs the complete sequence through `0015_workers_can_create_customers.sql`. Existing environments should receive the migrations they have not yet applied.

### Main records

| Record | Purpose |
| --- | --- |
| `businesses` | Company profile, contact information and logo reference |
| `business_members` | Company memberships and roles |
| `business_offices` | Offices belonging to a company |
| `business_member_offices` | Office assignments for members |
| `business_invites` | Team invitations and their state |
| `clients` | Customer name, contact details and TIN |
| `items` | Reusable product and service descriptions, prices, units and HS codes |
| `documents` | Proforma header, customer, vehicle, office, status and monetary totals |
| `document_lines` | Ordered item and service lines for a document |
| `document_number_counters` | Document numbering counters |
| `activity_log` | Document activity history |
| `business_payment_settings` | Business payment information |
| `business_public_payment` | View used for customer-facing mobile-money details |
| `platform_admins` | Platform administrator records |
| `legacy_business_claims` | Existing-business claim records |
| `security_audit_log` | Recorded administrative and application events |

A business has many customers, items, offices and documents. A document references a customer and contains ordered lines. A line may reference a reusable item. The document stores the creation date used in the preview.

### Migration index

| File prefix | Subject |
| --- | --- |
| 0001 | Initial schema |
| 0002 | Row policies |
| 0003 | Document numbering |
| 0004 | Proforma creation |
| 0005 | Company roles and invitations |
| 0006 | Local workspace proformas |
| 0007 | Business logos |
| 0008 | Proforma management |
| 0009 | Proforma confirmation |
| 0010 | Office and account integration |
| 0011 | Scoped application actions |
| 0012 | Platform administration and suspension |
| 0013 | Company data relationships |
| 0014 | Account and tenant changes |
| 0015 | Customer creation for workers |

These descriptions are an index. The SQL files contain the exact schema changes and function signatures. Keep applied migrations in history and add a new numbered file for future changes.

## Source map

```text
app/
  page.tsx                    Public landing page
  layout.tsx                  Root layout, metadata, theme and PWA runtime
  globals.css                 Shared design tokens and component styles
  dashboard/                  Overview and recent documents
  clients/                    Customer list and creation dialog
  documents/
    page.tsx                  Search and status sections
    proforma-filters.tsx      Search controls
    proforma-status-section.tsx
    a4-preview.tsx            Scaled A4 canvas
    example/                  Fictional two-page example
    new/                      Form, catalog and item suggestions
    [id]/                     Preview, edit, actions and PDF controls
  settings/                   Business profile form and page
  team/                       Offices, invitations and member controls
  platform-admin/             Company overview and suspension control
  login/, signup/              Account screens
  forgot-password/, reset-password/
  claim-company/, invitations/
  auth/                       Account callback
  api/                        Request handlers by feature
  components/                 Shared navigation and interface controls
  manifest.ts                 Web app manifest
lib/
  proforma.ts                 Totals, currency, status and words
  proforma-items.ts           Reusable item handling
  proforma-pdf.ts             PDF drawing and pagination
  business.ts                 Workspace-related helpers
  site-url.ts                 Site URL helper
  supabase/                   Supabase integration helpers
supabase/migrations/          Ordered SQL changes
public/                       Logos, icons, offline page and service worker
Second/                       Separate older prototype
```

### Shared components

- `app-shell.tsx` supplies workspace navigation and the page frame.
- `mobile-header-menu.tsx` and `workspace-switcher.tsx` provide compact navigation and workspace selection.
- `command-palette.tsx` provides a searchable navigation interface.
- `date-picker.tsx` and `option-picker.tsx` provide reusable input controls.
- `theme-toggle.tsx`, `pwa-install-button.tsx` and `pwa-runtime.tsx` handle appearance and installation-related behavior.
- `documents/new/item-catalog.ts` contains workshop suggestion categories and units. `item-prediction-input.tsx` presents suggestions while typing.

### Configuration files

- `package.json` lists scripts and dependencies. `package-lock.json` records the installed dependency versions.
- `next.config.ts` enables the project’s Next.js options and Tailwind CSS processing.
- `tsconfig.json` configures TypeScript and the `@/*` project-root alias.
- `eslint.config.mjs` contains lint configuration.
- `proxy.ts` participates in request handling for the Next.js application.
- `.gitignore` excludes generated builds, dependencies and local environment files.

## Interface and PWA

The interface uses shared CSS tokens for light and dark themes. Tailwind classes handle responsive layouts. The workspace shell switches between a desktop sidebar and a compact mobile header. Document previews retain an A4 canvas and scale it to the available width.

The manifest defines Kito’s name, standalone display mode, start URL and icons. In production, `pwa-runtime.tsx` registers `public/sw.js` when supported. The service worker caches selected static assets and provides the offline page for failed navigation. Workspace data is not an offline editing store.

## Development and deployment

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development |
| `npm run build` | Build the production application |
| `npm run start` | Serve a completed production build |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Check TypeScript without emitting files |

The deployed application uses Next.js hosting and a Supabase project. Configure the deployment environment through the hosting provider and use the intended database project. The repository does not establish that a remote deployment has applied every migration. The current deployment and database must be checked separately.

For UI changes, check both narrow and wide screens and both themes. For document changes, compare the preview and the downloaded PDF with short and long descriptions, optional vehicle fields, VAT on and off, a logo and multiple pages. Check the print viewer on the target browser and device.

## Verification and troubleshooting

| Symptom | Where to look |
| --- | --- |
| Workspace data does not load | Check the application’s configured project, connection and server error output. |
| New customer does not appear | Check the form result and refresh the customer list. |
| Item suggestions are missing | Check the catalog input component and saved item data. |
| Proforma totals differ | Compare quantities, prices and VAT selection with the shared calculation and stored totals. |
| PDF layout differs from preview | Inspect both the HTML preview and `lib/proforma-pdf.ts`; they are separate renderers. |
| PDF logo is missing | Check that the preview image loads and the browser can convert it to an image for PDF generation. |
| Print control does nothing | Check whether the browser blocked the new PDF tab. |
| Old interface appears after deployment | Check the deployed build and reload the browser; installed PWA assets may also be cached. |

There is no automated test script in the current package scripts. Type checking and linting cover code checks, while the production build and manual browser checks cover additional integration behavior.

## Separate prototype

`Second/` contains an older standalone workshop prototype. Its `index.html` embeds the interface and styles, `server.js` provides an Express API, and `database.js` initializes a SQLite database with example records. It uses a different data model from the Next.js application. It is not started by the main npm scripts and its Express and better-sqlite3 dependencies are not listed in the main package manifest. Treat it as a separate reference implementation.

## Workspace roles and everyday actions

Kito organizes work around a business and its offices. The workspace shown in the navigation determines which business the user is working in.

| Role | Typical work in the interface |
| --- | --- |
| Owner | Maintain the business profile, manage team membership and offices, and work with company documents. |
| Manager | Manage customers, business details, workers and offices, and review or confirm proformas. |
| Worker | Add customers and prepare proformas in the assigned office. Available document actions depend on the document and assignment. |
| Platform admin | View the platform company overview and manage company suspension state. |

The navigation and available controls vary by role. A missing action may be expected for the current workspace. Team membership and company ownership are separate from customer records.

## File-by-file guide

### Workspace screens

| File | What to change here |
| --- | --- |
| `app/page.tsx` | Landing page sections, calls to action and links |
| `app/dashboard/page.tsx` | Overview metrics, recent documents and first-time setup states |
| `app/clients/page.tsx` | Loads the customer list and passes it to the manager |
| `app/clients/clients-manager.tsx` | New-customer dialog, list and removal confirmation |
| `app/settings/page.tsx` | Business profile page and initial values |
| `app/settings/business-profile-form.tsx` | Profile fields, logo selection, upload and removal |
| `app/team/page.tsx` | Team workspace page |
| `app/team/office-form.tsx` | Office creation form |
| `app/team/invite-form.tsx` | Invitation form |
| `app/team/pending-invites.tsx` | Pending invitation list and cancellation |
| `app/team/member-controls.tsx` | Member role and office controls |
| `app/platform-admin/page.tsx` | Platform company overview |
| `app/platform-admin/suspension-control.tsx` | Company suspension control |
| `app/claim-company/page.tsx`, `claim-company-form.tsx` | Existing-business claim screen and form |
| `app/invitations/[token]/page.tsx`, `accept-invitation.tsx` | Invitation landing and acceptance screen |
| `app/auth-form.tsx` | Shared account form UI |
| `app/login/`, `signup/`, `forgot-password/`, `reset-password/` | Account page layouts |

### Document screens

| File | Responsibility |
| --- | --- |
| `app/documents/page.tsx` | Load documents, apply list filters and display status sections |
| `app/documents/proforma-filters.tsx` | Search form and query-string values |
| `app/documents/proforma-status-section.tsx` | Document cards for each status group |
| `app/documents/new/page.tsx` | Load customer and item choices for a new document |
| `app/documents/new/proforma-form.tsx` | Customer, vehicle, line-item and VAT inputs, summary and submission |
| `app/documents/new/item-catalog.ts` | Built-in workshop item names, categories and units |
| `app/documents/new/item-prediction-input.tsx` | Type-ahead item suggestions |
| `app/documents/[id]/edit/page.tsx` | Load an existing document into the shared form |
| `app/documents/[id]/page.tsx` | Saved document data and HTML preview |
| `app/documents/[id]/confirm-proforma-button.tsx` | Confirmation action and feedback |
| `app/documents/[id]/delete-proforma-button.tsx` | Delete confirmation and feedback |
| `app/documents/[id]/download-pdf-button.tsx` | Download the generated PDF |
| `app/documents/[id]/print-button.tsx` | Open the generated PDF for printing |
| `app/documents/[id]/pdf-action.ts` | Server action that returns the PDF |
| `app/documents/[id]/proforma-blob.ts` | Browser-side PDF preparation and logo conversion |
| `app/documents/a4-preview.tsx` | Fit-to-screen scaling and zoom |
| `app/documents/example/page.tsx` | Standalone fictional two-page illustration |

### Shared UI and libraries

| File | Responsibility |
| --- | --- |
| `app/components/app-shell.tsx` | Workspace frame, navigation and page heading |
| `app/components/mobile-header-menu.tsx` | Compact navigation for smaller screens |
| `app/components/workspace-switcher.tsx` | Workspace and office selection UI |
| `app/components/workspace-actions.tsx` | Shortcuts to new documents and customers |
| `app/components/command-palette.tsx` | Searchable navigation shortcuts |
| `app/components/date-picker.tsx` | Calendar input |
| `app/components/option-picker.tsx` | Searchable option selection |
| `app/components/theme-toggle.tsx` | Theme selection |
| `app/components/pwa-install-button.tsx` | Installation prompt UI |
| `app/components/pwa-runtime.tsx` | Theme color and service-worker registration |
| `app/error.tsx`, `app/loading.tsx` | Shared error and loading screens |
| `lib/proforma.ts` | Money formatting, status labels, totals and amount in words |
| `lib/proforma-items.ts` | Match line descriptions to saved items and handle newly created catalog entries |
| `lib/proforma-pdf.ts` | PDF layout, text wrapping, rows, pagination and footer |
| `lib/business.ts` | Workspace data and role types used across pages |
| `lib/site-url.ts` | Site URL utility |
| `lib/supabase/` | Supabase client integration modules |
| `public/` | Static logos, icons, service worker and offline page |

## Document data and layout notes

The creation form starts with one blank line. Selecting a saved product fills its description, HS code and price. Typing a custom description allows a new line to be recorded. The form requires a description, positive quantity and nonnegative price for each submitted line. The quantity input accepts decimals.

The form submits the customer ID, VAT choice, notes, vehicle fields and line array. The server stores the document and its ordered lines. The preview uses saved totals and the creation date. Display labels group draft, sent and viewed as Pending, and accepted and converted as Confirmed.

The PDF renderer uses millimetres on A4. It reserves room for the header, then draws rows until the footer boundary. Long descriptions wrap and can continue across pages. Continuation pages repeat the table heading. The footer contains subtotal, VAT, grand total, amount in words, optional payment information and signature. Unused space beneath the rows remains blank.

For a layout change, update the HTML preview and PDF renderer together. The preview uses CSS sizing and may flow differently for long content. The downloaded PDF is the reference for printed pages. Test short documents, long descriptions, many lines, missing optional fields and a long business name.

## Business form and customer details

The business form records the name, address, phone, email and TIN, plus logo and mobile-money fields. Its logo selector accepts PNG, JPEG and WebP images. The customer dialog records a required name and optional TIN, phone, email and address. A customer linked to a document may need that document reassigned or removed before deletion.

The customer list supports opening the creation dialog with `/clients?new=1`. The new-proforma page prompts for a customer when none exists. The overview also offers a first-customer shortcut.

## Assets and presentation

The public folder contains the Kito logos and installation icons. The root layout loads Geist and Geist Mono and sets page metadata. Shared color and surface tokens are defined in `app/globals.css`. PDF text sizes and coordinates are defined separately in `lib/proforma-pdf.ts`.

The `Second/` prototype has its own invoice statuses and settings record. Changes to the main app do not automatically update that prototype. Likewise, the sibling `my-app-mvp` directory outside this project is not part of the main app’s source map.
