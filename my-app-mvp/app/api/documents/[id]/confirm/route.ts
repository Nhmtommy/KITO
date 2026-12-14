import { NextResponse } from "next/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase);
  if (!access || !isManagerRole(access.role)) {
    return NextResponse.json({ error: "Company manager access required." }, { status: 403 });
  }
  const { id } = await params;

  const { data, error } = await supabase.rpc("confirm_proforma", {
    p_business_id: access.business.id,
    p_document_id: id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  if (!data) return NextResponse.json({ error: "Proforma not found." }, { status: 404 });
  return NextResponse.json({ id, status: "accepted" });
}
