# Kito Proforma

## Run locally

1. Create `.env.local` from `.env.example`.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the same Supabase project. Keep the service role key private.
3. Keep `KITO_NO_AUTH_MODE=true` for local development only.
4. In Supabase SQL Editor, run migrations `0004`, `0005`, and `0006` in order if they are not already installed. Do not rerun `RUN_ALL_ship2.sql` on a project with data.
5. From this folder, run `npm install`, then `npm run dev`.
6. Open [http://localhost:3000](http://localhost:3000).

The app opens directly to the proforma dashboard. Add a business profile, save customers, then create and print proformas. A single business is selected automatically; set `KITO_WORKSPACE_BUSINESS_ID` to choose a specific one.

This no-login workspace works only with `next dev`. The service role key stays on the server and the app blocks this mode in production. It is intended for local testing, not deployment.
