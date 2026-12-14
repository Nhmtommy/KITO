import type { CookieOptions } from "@supabase/ssr";

// Keep the Supabase session cookie across browser restarts. Supabase refreshes
// the access token while the refresh token remains valid; sign-out clears it.
export const SUPABASE_COOKIE_OPTIONS: CookieOptions = {
  path: "/",
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 400 * 24 * 60 * 60,
};
