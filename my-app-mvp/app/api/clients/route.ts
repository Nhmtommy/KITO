import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Your sign-in session could not be verified. Refresh the page; sign in again if needed." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase, user.id);
  if (!access) return NextResponse.json({ error: "Set up your business profile first." }, { status: 400 });
  if (access.role === "platform_admin") {
    return NextResponse.json({ error: "Platform administrators cannot create company customers." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "Customer name is required." }, { status: 400 });

  const { data: client, error } = await supabase.from("clients").insert({
    business_id: access.business.id,
    name,
    tin: typeof body.tin === "string" ? body.tin.trim() || null : null,
    email: typeof body.email === "string" ? body.email.trim() || null : null,
    phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
    address: typeof body.address === "string" ? body.address.trim() || null : null,
  }).select("id, name, tin, email, phone, address").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(client, { status: 201 });
}
