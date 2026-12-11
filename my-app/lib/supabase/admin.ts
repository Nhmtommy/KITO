import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** Privileged Auth administration only. Never use this client for ordinary tenant data queries. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("Set the server-only SUPABASE_SECRET_KEY.");
  return createSupabaseClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
