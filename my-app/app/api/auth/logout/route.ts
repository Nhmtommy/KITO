import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  let next = "/login";
  try {
    const form = await request.formData();
    const requested = form.get("next");
    if (typeof requested === "string" && requested.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\")) {
      const destination = new URL(requested, request.url);
      if (destination.origin === new URL(request.url).origin) next = `/login?next=${encodeURIComponent(`${destination.pathname}${destination.search}${destination.hash}`)}`;
    }
  } catch {
    // Sign-out also serves forms that do not include a return destination.
  }
  return NextResponse.redirect(new URL(next, request.url), { status: 303 });
}
