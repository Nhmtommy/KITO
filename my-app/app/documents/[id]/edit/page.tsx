import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { getWorkspaceAccess, requireAuthenticatedUser } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import ProformaForm, { type ClientOption, type ItemOption, type ProformaFormInitialData } from "@/app/documents/new/proforma-form";

export const instant = false;

type SavedLine = {
  id: string;
  item_id: string | null;
  description: string;
  hs_code: string | null;
  quantity: number;
  unit_price: number;
  order: number;
};

export default async function EditProformaPage({ params }: PageProps<"/documents/[id]/edit">) {
  const { id } = await params;
  const supabase = await createClient();
  const currentUser = await requireAuthenticatedUser(supabase);
  const access = await getWorkspaceAccess(supabase, currentUser.id);
  if (!access) redirect("/settings");
  if (access.role === "platform_admin") redirect(`/documents/${id}`);
  const business = access.business;

  const { data: rawDocument, error: documentError } = await supabase
    .from("documents")
    .select("id, number, created_by, client_id, vat_enabled, notes, vehicle, registration_number, mileage")
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (documentError) throw new Error(`Could not load proforma for editing: ${documentError.message}`);
  if (!rawDocument) notFound();
  if (access.role === "worker" && rawDocument.created_by !== currentUser.id) redirect(`/documents/${id}`);

  const [{ data: rawLines, error: linesError }, { data: rawClients }, { data: rawItems }] = await Promise.all([
    supabase.from("document_lines").select("*").eq("document_id", id).eq("business_id", business.id).order("order", { ascending: true }),
    supabase.from("clients").select("id, name, tin, phone, address").eq("business_id", business.id).order("name"),
    supabase.from("items").select("id, description, unit_price, hs_code, unit").eq("business_id", business.id).order("description"),
  ]);
  if (linesError) throw new Error(`Could not load proforma items for editing: ${linesError.message}`);
  const clients = (rawClients ?? []) as ClientOption[];
  const items = (rawItems ?? []) as ItemOption[];
  const document = rawDocument as unknown as {
    id: string;
    number: string;
    created_by: string | null;
    client_id: string;
    vat_enabled: boolean;
    notes: string | null;
    vehicle: string | null;
    registration_number: string | null;
    mileage: string | null;
    lines: SavedLine[];
  };
  document.lines = rawLines ?? [];
  const initialData: ProformaFormInitialData = {
    clientId: document.client_id,
    vatEnabled: document.vat_enabled,
    notes: document.notes ?? "",
    vehicle: document.vehicle ?? "",
    registrationNumber: document.registration_number ?? "",
    mileage: document.mileage ?? "",
    lines: [...document.lines]
      .sort((a, b) => a.order - b.order)
      .map((line) => ({
        item_id: line.item_id,
        description: line.description,
        hs_code: line.hs_code ?? "",
        quantity: Number(line.quantity),
        unit_price: Number(line.unit_price),
      })),
  };

  return (
    <AppShell
      active="/documents"
      eyebrow={business.name}
      businessName={business.name}
      businessLogoUrl={business.logo_url}
      title="Edit proforma"
      description={`Update ${document.number}. Saving will update the existing proforma and keep its number.`}
      action={<Link href={`/documents/${document.id}`} className="button-secondary">Cancel</Link>}
    >
      <ProformaForm clients={clients} items={items} documentId={document.id} initialData={initialData} />
    </AppShell>
  );
}
