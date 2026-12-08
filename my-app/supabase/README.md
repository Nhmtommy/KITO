# Supabase

These migrations keep the existing schema and RLS policies. `RUN_ALL_ship2.sql` is a historical bootstrap script with a reset section; do not run it against a project that contains data.

## Required migrations

Run the migrations in Supabase SQL Editor, in order, if they are not already installed:

1. `0001_init_schema.sql`
2. `0002_rls_policies.sql`
3. `0003_next_document_number.sql`
4. `0004_create_proformas.sql`
5. `0005_company_roles_and_invites.sql`
6. `0006_local_workspace_proformas.sql`

Migration 0006 enables the Next.js server's `service_role` to create proformas in local no-login mode and makes business creation work with a null `user_id`. It does not allow anon or public database access and does not change the existing RLS policies.

## Local functionality mode

The app's login, signup, invite, and worker screens have been removed. The server uses `SUPABASE_SERVICE_ROLE_KEY` only when `NODE_ENV=development` and `KITO_NO_AUTH_MODE=true`. Never put this key in a `NEXT_PUBLIC_` variable, commit it, or deploy this no-login workspace.

By default, Kito uses the earliest business as its single local workspace. Set `KITO_WORKSPACE_BUSINESS_ID` in `.env.local` to select a specific business.
