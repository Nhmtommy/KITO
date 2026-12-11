import { NextResponse } from "next/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { removeNewItemsAfterFailure, saveNewItemsForProforma } from "@/lib/proforma-items";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Set up your business profile before editing proformas." }, { status: 400 });
  if (access.role === "platform_admin") {
    return NextResponse.json({ error: "Platform administrators cannot edit company proformas." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof body.clientId !== "string" || typeof body.vatEnabled !== "boolean" ||
      !Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: "Choose a customer and add at least one line item." }, { status: 400 });
  }

  const lines = [];
  for (const [index, raw] of body.lines.entries()) {
    if (typeof raw !== "object" || raw === null) {
      return NextResponse.json({ error: `Line ${index + 1} is incomplete.` }, { status: 400 });
    }
    const line = raw as Record<string, unknown>;
    const description = typeof line.description === "string" ? line.description.trim() : "";
    const quantity = Number(line.quantity);
    const unitPrice = Number(line.unit_price);
    if (!description || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
      return NextResponse.json({ error: `Check the description, quantity and price on line ${index + 1}.` }, { status: 400 });
    }
    lines.push({
      item_id: typeof line.item_id === "string" && line.item_id ? line.item_id : null,
      description,
      hs_code: typeof line.hs_code === "string" ? line.hs_code.trim() : "",
      quantity,
      unit_price: unitPrice,
      line_order: index,
    });
  }

  const { id } = await params;
  const business = access.business;
  const { data: existing } = await supabase.from("documents").select("created_by,status,office_id").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!existing) return NextResponse.json({ error: "Proforma not found or access denied." }, { status: 404 });
  if (!isManagerRole(access.role) && (existing.created_by !== user.id || existing.office_id !== access.office.id || !["draft", "sent", "viewed"].includes(existing.status))) {
    return NextResponse.json({ error: "You do not have permission to edit this proforma." }, { status: 403 });
  }

  let savedItems: Awaited<ReturnType<typeof saveNewItemsForProforma>>;
  try {
    savedItems = await saveNewItemsForProforma(supabase, business.id, lines);
  } catch {
    return NextResponse.json({ error: "Could not save a new item to your item library. Please try again." }, { status: 500 });
  }

  const { error } = await supabase.rpc("update_proforma", {
    p_business_id: business.id,
    p_document_id: id,
    p_client_id: body.clientId,
    p_lines: savedItems.lines,
    p_vat_enabled: body.vatEnabled,
    p_valid_until: new Date().toISOString().slice(0, 10),
    p_notes: typeof body.notes === "string" ? body.notes : null,
    p_vehicle: typeof body.vehicle === "string" ? body.vehicle : null,
    p_registration_number: typeof body.registrationNumber === "string" ? body.registrationNumber : null,
    p_mileage: typeof body.mileage === "string" ? body.mileage : null,
  });
  if (error) {
    await removeNewItemsAfterFailure(supabase, business.id, savedItems.createdItemIds);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ id });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  if (access.role === "platform_admin") {
    return NextResponse.json({ error: "Platform administrators cannot delete company proformas." }, { status: 403 });
  }
  const { id } = await params;

  const { data, error } = await supabase.rpc("delete_proforma", {
    p_business_id: access.business.id,
    p_document_id: id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Proforma not found." }, { status: 404 });
  return NextResponse.json({ id, deleted: true });
}
