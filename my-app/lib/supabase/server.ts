import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** Temporary server-only workspace access until Clerk is added. */
export function isLocalWorkspaceEnabled() {
  return true;
}

export async function createClient() {
  if (!isLocalWorkspaceEnabled()) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable the workspace.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("The no-login workspace needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  return createSupabaseClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
