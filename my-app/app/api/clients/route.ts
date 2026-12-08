import { NextResponse } from "next/server";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { getWorkspaceBusiness } from "@/lib/business";

export async function POST(request: Request) {
  if (!isLocalWorkspaceEnabled()) return NextResponse.json({ error: "Local workspace is disabled." }, { status: 404 });
  const supabase = await createClient();
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "Customer name is required." }, { status: 400 });

  const business = await getWorkspaceBusiness(supabase);
  if (!business) return NextResponse.json({ error: "Set up your business profile first." }, { status: 400 });
  const { data: client, error } = await supabase.from("clients").insert({
    business_id: business.id,
    name,
    tin: typeof body.tin === "string" ? body.tin.trim() || null : null,
    email: typeof body.email === "string" ? body.email.trim() || null : null,
    phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
    address: typeof body.address === "string" ? body.address.trim() || null : null,
  }).select("id, name, tin, phone, address").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(client, { status: 201 });
}
