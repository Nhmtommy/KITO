import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requestedNext = request.nextUrl.searchParams.get("next") ?? "/dashboard";
  let next = "/dashboard";
  try {
    const destination = new URL(requestedNext, request.url);
    if (destination.origin === request.nextUrl.origin && requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")) next = `${destination.pathname}${destination.search}${destination.hash}`;
  } catch { /* Use the safe default route for malformed destinations. */ }
  if (!code) {
    const login = new URL("/login", request.url);
    login.searchParams.set("error", "auth_callback");
    if (next !== "/dashboard") login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const login = new URL("/login", request.url);
    login.searchParams.set("error", error.message);
    if (next !== "/dashboard") login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }
  return NextResponse.redirect(new URL(next, request.url));
}
