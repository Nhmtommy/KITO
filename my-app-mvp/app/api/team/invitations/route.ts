import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedUser, getWorkspaceAccess } from "@/lib/business";
import { siteUrl } from "@/lib/site-url";

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase, user.id);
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
  const { data: invitationData, error } = await supabase.rpc("create_business_invitation", {
    p_business_id: access.business.id,
    p_invited_email: email,
    p_role: role,
    p_office_id: officeId,
    p_token_hash: tokenHash,
  });
  if (error) {
    const message = error.message.toLowerCase();
    const conflict = message.includes("already belongs") || message.includes("pending invitation");
    return NextResponse.json({ error: error.message }, { status: conflict ? 409 : 400 });
  }
  const invitation = Array.isArray(invitationData) ? invitationData[0] : invitationData;
  if (!invitation || typeof invitation.expires_at !== "string") {
    return NextResponse.json({ error: "The invitation was created but its expiry could not be confirmed." }, { status: 500 });
  }
  const invitationUrl = siteUrl(`/invitations/${rawToken}`).toString();
  // Supabase sends an authentication invite to new accounts. The one-use Kito
  // invitation link is returned for the manager to share through their channel.
  let authInviteSent = false;
  try {
    const invited = await createAdminClient().auth.admin.inviteUserByEmail(email, {
      redirectTo: siteUrl(`/auth/callback?next=${encodeURIComponent(`/invitations/${rawToken}`)}`).toString(),
    });
    authInviteSent = !invited.error;
  } catch {
    // Existing Auth accounts can use the Kito invitation URL after signing in.
  }
  return NextResponse.json({ invitationUrl, authInviteSent, expiresAt: invitation.expires_at }, { status: 201 });
}
