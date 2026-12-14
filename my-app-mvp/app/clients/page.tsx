import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceAccess, isManagerRole, requireAuthenticatedUser } from "@/lib/business";
import ClientsManager, { type ClientRecord } from "./clients-manager";

export const instant = false;

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  const supabase = await createClient();
  const user = await requireAuthenticatedUser(supabase);
  const params = await searchParams;
  const access = await getWorkspaceAccess(supabase, user.id);
  if (!access) redirect("/settings");
  const business = access.business;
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
      <ClientsManager initial={(data ?? []) as ClientRecord[]} canManage={isManagerRole(access.role)} canAdd={access.role !== "platform_admin"} openNewOnLoad={params.new === "1"} />
    </AppShell>
  );
}
