import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** The privileged client can only be used by a local development server. */
export function isLocalWorkspaceEnabled() {
  return process.env.NODE_ENV === "development" && process.env.KITO_NO_AUTH_MODE === "true";
}

export async function createClient() {
  if (!isLocalWorkspaceEnabled()) {
    throw new Error("The local workspace can only access Supabase during next dev with KITO_NO_AUTH_MODE=true.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Local no-login mode needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  return createSupabaseClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
