import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceAccess } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase);
  if (!access || !["owner", "manager"].includes(access.role)) return NextResponse.json({ error: "Company manager access required." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role === "manager" ? "manager" : "worker";
  const officeId = typeof body.officeId === "string" ? body.officeId : access.office.id;
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (role === "manager" && access.role !== "owner") return NextResponse.json({ error: "Only the company owner can invite managers." }, { status: 403 });
  if (!access.offices.some((office) => office.id === officeId)) return NextResponse.json({ error: "Choose an office you manage." }, { status: 400 });
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const { error } = await supabase.from("business_invites").insert({
    business_id: access.business.id, created_by: auth.user.id, invited_email: email,
    token_hash: tokenHash, role, office_id: officeId,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const { data: existingMember } = await supabase.from("business_members").select("user_id").eq("business_id", access.business.id).eq("email", email).maybeSingle();
  if (existingMember) {
    await supabase.from("business_invites").delete().eq("business_id", access.business.id).eq("token_hash", tokenHash);
    return NextResponse.json({ error: "This email already belongs to the company." }, { status: 409 });
  }
  const invitationUrl = new URL(`/invitations/${rawToken}`, request.url).toString();
  // Supabase sends an authentication invite to new accounts. The one-use Kito
  // invitation link is returned for the manager to share through their channel.
  let authInviteSent = false;
  try {
    const invited = await createAdminClient().auth.admin.inviteUserByEmail(email, {
      redirectTo: new URL(`/auth/callback?next=${encodeURIComponent(`/invitations/${rawToken}`)}`, request.url).toString(),
    });
    authInviteSent = !invited.error;
  } catch {
    // Existing Auth accounts can use the Kito invitation URL after signing in.
  }
  return NextResponse.json({ invitationUrl, authInviteSent, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() }, { status: 201 });
}
