import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { getWorkspaceBusiness } from "@/lib/business";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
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
  if (!isLocalWorkspaceEnabled()) redirect("/");
  const { id } = await params;
  const supabase = await createClient();
  const business = await getWorkspaceBusiness(supabase);
  if (!business) redirect("/settings");

  const { data: rawDocument, error: documentError } = await supabase
    .from("documents")
    .select("id, number, client_id, vat_enabled, notes, vehicle, registration_number, mileage, lines:document_lines(*)")
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (documentError || !rawDocument) notFound();

  const [{ data: rawClients }, { data: rawItems }] = await Promise.all([
    supabase.from("clients").select("id, name, tin, phone, address").eq("business_id", business.id).order("name"),
    supabase.from("items").select("id, description, unit_price, hs_code, unit").eq("business_id", business.id).order("description"),
  ]);
  const clients = (rawClients ?? []) as ClientOption[];
  const items = (rawItems ?? []) as ItemOption[];
  const document = rawDocument as unknown as {
    id: string;
    number: string;
    client_id: string;
    vat_enabled: boolean;
    notes: string | null;
    vehicle: string | null;
    registration_number: string | null;
    mileage: string | null;
    lines: SavedLine[];
  };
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
