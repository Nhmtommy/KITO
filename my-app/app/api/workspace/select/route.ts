import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceBusinesses } from "@/lib/business";

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let body: { businessId?: unknown; officeId?: unknown };
  try { body = await request.json() as { businessId?: unknown; officeId?: unknown }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.businessId !== "string") return NextResponse.json({ error: "Choose a company." }, { status: 400 });
  const businesses = await getWorkspaceBusinesses(supabase);
  const business = businesses.find((item) => item.id === body.businessId);
  if (!business) return NextResponse.json({ error: "Company access denied." }, { status: 403 });
  const officesQuery = business.role === "owner" || business.role === "manager" || business.role === "platform_admin"
    ? supabase.from("business_offices").select("id").eq("business_id", business.id)
    : supabase.from("business_member_offices").select("office_id").eq("business_id", business.id).eq("user_id", user.id);
  const { data: rows, error } = await officesQuery;
  if (error || !rows?.length) return NextResponse.json({ error: "No office access for this company." }, { status: 403 });
  const officeId = rows.some((row) => ("id" in row ? row.id : row.office_id) === body.officeId)
    ? body.officeId as string
    : ("id" in rows[0] ? rows[0].id : rows[0].office_id);
  const response = NextResponse.json({ success: true });
  const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  response.cookies.set("kito-active-business", business.id, options);
  response.cookies.set("kito-active-office", officeId, options);
  return response;
}
