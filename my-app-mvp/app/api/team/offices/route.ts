import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase);
  if (!access || !isManagerRole(access.role)) return NextResponse.json({ error: "Company manager access required." }, { status: 403 });
  let body: { name?: unknown };
  try { body = await request.json() as { name?: unknown }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80) return NextResponse.json({ error: "Enter an office name under 80 characters." }, { status: 400 });
  const { data, error } = await supabase.from("business_offices").insert({ business_id: access.business.id, name }).select("id,name").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data, { status: 201 });
}
