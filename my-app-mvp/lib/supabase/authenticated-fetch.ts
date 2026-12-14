"use client";

import { createClient } from "@/lib/supabase/client";

/** Retry a same-origin API call once after refreshing a stale browser session. */
export async function authenticatedFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init);
  if (response.status !== 401) return response;

  const { data, error } = await createClient().auth.refreshSession();
  if (error || !data.session) return response;
  return fetch(input, init);
}
