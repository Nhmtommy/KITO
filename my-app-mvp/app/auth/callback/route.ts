import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SITE_ORIGIN, siteUrl } from "@/lib/site-url";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requestedNext = request.nextUrl.searchParams.get("next") ?? "/dashboard";
  let next = "/dashboard";
  try {
    const destination = new URL(requestedNext, SITE_ORIGIN);
    if (destination.origin === SITE_ORIGIN && requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")) next = `${destination.pathname}${destination.search}${destination.hash}`;
  } catch { /* Use the safe default route for malformed destinations. */ }
  if (!code) {
    const login = siteUrl("/login");
    login.searchParams.set("error", "auth_callback");
    if (next !== "/dashboard") login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const login = siteUrl("/login");
    login.searchParams.set("error", error.message);
    if (next !== "/dashboard") login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }
  return NextResponse.redirect(siteUrl(next));
}
