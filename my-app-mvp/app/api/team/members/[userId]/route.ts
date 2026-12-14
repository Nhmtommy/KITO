import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess } from "@/lib/business";

type Context = { params: Promise<{ userId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Company workspace not found." }, { status: 404 });
  const { userId } = await params;
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const hasRole = Object.hasOwn(body, "role");
  const hasOffice = Object.hasOwn(body, "officeId");
  if (!hasRole && !hasOffice) return NextResponse.json({ error: "Choose a role or office change." }, { status: 400 });
  if (hasRole && body.role !== "manager" && body.role !== "worker") {
    return NextResponse.json({ error: "Choose a valid team role." }, { status: 400 });
  }
  if (hasOffice && (typeof body.officeId !== "string" || !body.officeId)) {
    return NextResponse.json({ error: "Choose a valid office." }, { status: 400 });
  }
  const { error } = await supabase.rpc("update_business_member", {
    p_business_id: access.business.id,
    p_user_id: userId,
    p_role: hasRole ? body.role : null,
    p_office_id: hasOffice ? body.officeId : null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: Context) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Company workspace not found." }, { status: 404 });
  const { userId } = await params;
  const { error } = await supabase.rpc("remove_business_member", { p_business_id: access.business.id, p_user_id: userId });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ success: true });
}
