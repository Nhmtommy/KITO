import { NextResponse } from "next/server";
import { getWorkspaceBusiness } from "@/lib/business";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isLocalWorkspaceEnabled()) return NextResponse.json({ error: "Workspace is disabled." }, { status: 404 });
  const { id } = await params;
  const supabase = await createClient();
  const business = await getWorkspaceBusiness(supabase);
  if (!business) return NextResponse.json({ error: "Business not found." }, { status: 404 });

  const { data, error } = await supabase.rpc("confirm_proforma", {
    p_business_id: business.id,
    p_document_id: id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  if (!data) return NextResponse.json({ error: "Proforma not found." }, { status: 404 });
  return NextResponse.json({ id, status: "accepted" });
}
