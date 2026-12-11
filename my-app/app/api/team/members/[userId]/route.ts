import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceAccess } from "@/lib/business";

type Context = { params: Promise<{ userId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Company workspace not found." }, { status: 404 });
  const { userId } = await params;
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const { data: membership } = await supabase.from("business_members").select("role").eq("business_id", access.business.id).eq("user_id", userId).maybeSingle();
  if (!membership) return NextResponse.json({ error: "Team member not found." }, { status: 404 });
  if (typeof body.role === "string") {
    const { error } = await supabase.rpc("set_member_role", { p_business_id: access.business.id, p_user_id: userId, p_role: body.role });
    if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (typeof body.officeId === "string") {
    const { error } = await supabase.rpc("assign_member_office", { p_business_id: access.business.id, p_user_id: userId, p_office_id: body.officeId });
    if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  }
  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: Context) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Company workspace not found." }, { status: 404 });
  const { userId } = await params;
  const { error } = await supabase.rpc("remove_business_member", { p_business_id: access.business.id, p_user_id: userId });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ success: true });
}
