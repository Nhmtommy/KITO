 import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase);
  if (!access || !isManagerRole(access.role)) return NextResponse.json({ error: "Company manager access required." }, { status: 403 });
  const { id } = await params;
  const { data, error } = await supabase.rpc("revoke_business_invitation", {
    p_business_id: access.business.id,
    p_invitation_id: id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Invitation not found or already used." }, { status: 404 });
  return NextResponse.json({ success: true });
}
