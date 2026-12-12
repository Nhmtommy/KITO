import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Your sign-in session could not be verified. Refresh the page; sign in again if needed." }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const str = (key: string) => typeof body[key] === "string" ? (body[key] as string).trim() : "";
  const name = str("name"), tin = str("tin"), address = str("address"), phone = str("phone"), email = str("email");
  const momoMtn = str("momo_mtn"), momoAirtel = str("momo_airtel");
  if (!name || !address || !phone) return NextResponse.json({ error: "Business name, address and phone are required." }, { status: 400 });

  const access = await getWorkspaceAccess(supabase, user.id);
  if (access) {
    if (!isManagerRole(access.role)) {
      return NextResponse.json({ error: "Company owner or manager access required." }, { status: 403 });
    }
    const { error } = await supabase.rpc("update_business_profile", {
      p_business_id: access.business.id, p_name: name, p_tin: tin || null, p_address: address,
      p_phone: phone, p_email: email || null, p_momo_mtn: momoMtn || null, p_momo_airtel: momoAirtel || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 403 });
    return NextResponse.json({ success: true });
  }

  const { data: businessId, error } = await supabase.rpc("create_business_for_current_user", {
    p_name: name, p_tin: tin || null, p_address: address, p_phone: phone, p_email: email || null,
    p_default_currency: "UGX", p_vat_enabled: true, p_momo_mtn: momoMtn || null, p_momo_airtel: momoAirtel || null,
  });
  if (error || typeof businessId !== "string") {
    const conflict = error?.message.toLowerCase().includes("already belongs") ?? false;
    return NextResponse.json({ error: error?.message ?? "Could not create company." }, { status: conflict ? 409 : 400 });
  }
  const response = NextResponse.json({ success: true, business_id: businessId });
  response.cookies.set("kito-active-business", businessId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return response;
}
