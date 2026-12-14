import { NextResponse } from "next/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Your sign-in session could not be verified. Refresh the page; sign in again if needed." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase, user.id);
  if (!access) return NextResponse.json({ error: "Company workspace not found." }, { status: 403 });
  if (!isManagerRole(access.role)) {
    return NextResponse.json({ error: "Company manager access required." }, { status: 403 });
  }
  const { id } = await params;

  const { data, error } = await supabase
    .from("clients")
    .delete()
    .eq("id", id)
    .eq("business_id", access.business.id)
    .select("id")
    .maybeSingle();

  if (error?.code === "23503") {
    return NextResponse.json({ error: "This customer is used on saved proformas. Reassign or delete those proformas before removing the customer." }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: "Could not remove this customer." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  return NextResponse.json({ id, deleted: true });
}
