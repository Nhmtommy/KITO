import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceAccess, isManagerRole } from "@/lib/business";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const access = await getWorkspaceAccess(supabase);
  if (!access || !isManagerRole(access.role)) return NextResponse.json({ error: "Company manager access required." }, { status: 403 });
  const { id } = await params;
  const { error } = await supabase.from("business_invites").delete().eq("id", id).eq("business_id", access.business.id).is("accepted_at", null);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
