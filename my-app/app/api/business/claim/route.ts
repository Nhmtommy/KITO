import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let body: { businessId?: unknown };
  try { body = await request.json() as { businessId?: unknown }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.businessId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.businessId)) return NextResponse.json({ error: "Enter a valid company ID." }, { status: 400 });
  const { data, error } = await supabase.rpc("claim_legacy_business", { p_business_id: body.businessId });
  if (error) {
    const conflict = error.message.toLowerCase().includes("already belongs");
    return NextResponse.json({ error: error.message }, { status: conflict ? 409 : 403 });
  }
  const response = NextResponse.json({ success: true });
  const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  response.cookies.set("kito-active-business", data, options);
  const { data: office } = await supabase.from("business_member_offices").select("office_id").eq("business_id", data).limit(1).maybeSingle();
  if (office?.office_id) response.cookies.set("kito-active-office", office.office_id, options);
  return response;
}
