import { NextResponse } from "next/server";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { getWorkspaceBusiness } from "@/lib/business";

export async function POST(request: Request) {
  if (!isLocalWorkspaceEnabled()) return NextResponse.json({ error: "Local workspace is disabled." }, { status: 404 });
  const supabase = await createClient();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const tin = String(body.tin ?? "").trim() || null;
  const address = String(body.address ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const email = String(body.email ?? "").trim() || null;
  const momoMtn = String(body.momo_mtn ?? "").trim() || null;
  const momoAirtel = String(body.momo_airtel ?? "").trim() || null;

  if (!name || !address || !phone) {
    return NextResponse.json(
      { error: "Business name, address and phone are required." },
      { status: 400 }
    );
  }

  const profile = {
    name,
    tin,
    address,
    phone,
    email,
    momo_mtn_code: momoMtn,
    momo_airtel_code: momoAirtel,
  };
  const business = await getWorkspaceBusiness(supabase);
  if (!business && process.env.KITO_WORKSPACE_BUSINESS_ID) {
    return NextResponse.json({ error: "KITO_WORKSPACE_BUSINESS_ID does not match a business in Supabase." }, { status: 400 });
  }
  const { error } = business
    ? await supabase.from("businesses").update(profile).eq("id", business.id)
    : await supabase.from("businesses").insert({ ...profile, user_id: null });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
