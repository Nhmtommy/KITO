import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let body: { suspended?: unknown };
  try { body = await request.json() as { suspended?: unknown }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.suspended !== "boolean") return NextResponse.json({ error: "Choose a valid company status." }, { status: 400 });
  const { id } = await params;
  const { error } = await supabase.rpc("set_business_suspension", { p_business_id: id, p_suspended: body.suspended });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ success: true });
}
