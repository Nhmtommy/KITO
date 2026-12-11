import { NextResponse } from "next/server";
import { getWorkspaceBusiness } from "@/lib/business";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isLocalWorkspaceEnabled()) return NextResponse.json({ error: "Workspace is disabled." }, { status: 404 });
  const { id } = await params;
  const supabase = await createClient();
  const business = await getWorkspaceBusiness(supabase);
  if (!business) return NextResponse.json({ error: "Business not found." }, { status: 404 });

  const { data, error } = await supabase
    .from("clients")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id)
    .select("id")
    .maybeSingle();

  if (error?.code === "23503") {
    return NextResponse.json({ error: "This customer is used on saved proformas. Reassign or delete those proformas before removing the customer." }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: "Could not remove this customer." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  return NextResponse.json({ id, deleted: true });
}
