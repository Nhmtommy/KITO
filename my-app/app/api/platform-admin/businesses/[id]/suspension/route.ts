import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/business";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let body: { suspended?: unknown };
  try { body = await request.json() as { suspended?: unknown }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.suspended !== "boolean") return NextResponse.json({ error: "Choose a valid company status." }, { status: 400 });
  const { id } = await params;
  if (body.suspended) {
    const [{ data: platformAdmins, error: adminReadError }, { data: members, error: memberReadError }] = await Promise.all([
      supabase.from("platform_admins").select("user_id"),
      supabase.from("business_members").select("user_id").eq("business_id", id),
    ]);
    if (adminReadError || memberReadError) return NextResponse.json({ error: "Could not verify account protections." }, { status: 500 });
    const protectedByAdmin = (members ?? []).some((member) => (platformAdmins ?? []).some((admin) => admin.user_id === member.user_id));
    if (protectedByAdmin) return NextResponse.json({ error: "This company has a platform administrator and cannot be suspended." }, { status: 409 });
    const { data: actorMembership } = await supabase.from("business_members").select("user_id").eq("business_id", id).eq("user_id", user.id).maybeSingle();
    if (actorMembership) return NextResponse.json({ error: "You cannot suspend a company you belong to." }, { status: 409 });
  }
  const { error } = await supabase.rpc("set_business_suspension", { p_business_id: id, p_suspended: body.suspended });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ success: true });
}
