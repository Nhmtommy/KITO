import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess } from "@/lib/business";
import { removeNewItemsAfterFailure, saveNewItemsForProforma, type ProformaItemLine } from "@/lib/proforma-items";

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!(await getAuthenticatedUser(supabase))) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase);
  if (!access) return NextResponse.json({ error: "Set up your business profile before creating a proforma." }, { status: 400 });
  if (access.role === "platform_admin") {
    return NextResponse.json({ error: "Platform administrators cannot create company proformas." }, { status: 403 });
  }

  let body: { clientId?: unknown; vatEnabled?: unknown; notes?: unknown; vehicle?: unknown; registrationNumber?: unknown; mileage?: unknown; lines?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (typeof body.clientId !== "string" || typeof body.vatEnabled !== "boolean" || !Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: "Choose a client and add at least one line item." }, { status: 400 });
  }

  const lines: ProformaItemLine[] = [];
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
      hs_code: typeof line.hs_code === "string" ? line.hs_code : "",
      quantity,
      unit_price: unitPrice,
      line_order: index,
    });
  }

  const business = access.business;

  let savedItems: Awaited<ReturnType<typeof saveNewItemsForProforma>>;
  try {
    savedItems = await saveNewItemsForProforma(supabase, business.id, lines);
  } catch {
    return NextResponse.json({ error: "Could not save a new item to your item library. Please try again." }, { status: 500 });
  }

  const { data, error } = await supabase.rpc("create_proforma_for_office", {
    p_business_id: business.id,
    p_office_id: access.office.id,
    p_client_id: body.clientId,
    p_lines: savedItems.lines,
    p_vat_enabled: body.vatEnabled,
    p_document_date: new Date().toISOString().slice(0, 10),
    p_notes: typeof body.notes === "string" ? body.notes : null,
    p_vehicle: typeof body.vehicle === "string" ? body.vehicle : null,
    p_registration_number: typeof body.registrationNumber === "string" ? body.registrationNumber : null,
    p_mileage: typeof body.mileage === "string" ? body.mileage : null,
  });
  if (error) {
    await removeNewItemsAfterFailure(supabase, business.id, savedItems.createdItemIds);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  const created = Array.isArray(data) ? data[0] : data;
  if (!created || typeof created.document_id !== "string") {
    await removeNewItemsAfterFailure(supabase, business.id, savedItems.createdItemIds);
    return NextResponse.json({ error: "The proforma could not be saved." }, { status: 500 });
  }
  return NextResponse.json({ id: created.document_id, number: created.document_number }, { status: 201 });
}
