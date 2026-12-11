import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { getWorkspaceBusiness } from "@/lib/business";
import ClientsManager, { type ClientRecord } from "./clients-manager";

export const instant = false;

export default async function ClientsPage() {
  if (!isLocalWorkspaceEnabled()) redirect("/");
  const supabase = await createClient();
  const business = await getWorkspaceBusiness(supabase);
  if (!business) redirect("/settings");
  const { data } = await supabase
    .from("clients")
    .select("id, name, tin, email, phone, address")
    .eq("business_id", business.id)
    .order("name");

  return (
    <AppShell
      active="/clients"
      eyebrow={business.name}
      businessName={business.name}
      businessLogoUrl={business.logo_url}
      title="Customers"
      description="Save customer details once, then select them on each new proforma."
    >
      <ClientsManager initial={(data ?? []) as ClientRecord[]} />
    </AppShell>
  );
}
