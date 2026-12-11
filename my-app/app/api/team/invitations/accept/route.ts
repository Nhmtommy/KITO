import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in before accepting the invitation." }, { status: 401 });
  let body: { token?: unknown };
  try { body = await request.json() as { token?: unknown }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.token !== "string" || !/^[a-f0-9]{64}$/i.test(body.token)) return NextResponse.json({ error: "Invalid invitation link." }, { status: 400 });
  const tokenHash = createHash("sha256").update(body.token).digest("hex");
  const { data: businessId, error } = await supabase.rpc("accept_business_invite", { p_token_hash: tokenHash });
  if (error) {
    const message = error.message.toLowerCase();
    const conflict = message.includes("already belongs") || message.includes("another active company invitation");
    return NextResponse.json({ error: error.message }, { status: conflict ? 409 : 400 });
  }
  const { data: office } = await supabase.from("business_member_offices").select("office_id").eq("business_id", businessId).eq("user_id", user.id).limit(1).maybeSingle();
  const response = NextResponse.json({ success: true });
  response.cookies.set("kito-active-business", businessId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  if (office?.office_id) response.cookies.set("kito-active-office", office.office_id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return response;
}
