import { redirect } from "next/navigation";
import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { getWorkspaceBusiness } from "@/lib/business";
import ProformaForm, { type ClientOption, type ItemOption } from "./proforma-form";

export const instant = false;

export default async function NewProformaPage() {
  if (!isLocalWorkspaceEnabled()) redirect("/");
  const supabase = await createClient();
  const business = await getWorkspaceBusiness(supabase);
  if (!business) redirect("/settings");

  const [{ data: rawClients }, { data: rawItems }] = await Promise.all([
    supabase.from("clients").select("id, name, tin, phone, address").eq("business_id", business.id).order("name"),
    supabase.from("items").select("id, description, unit_price, hs_code, unit").eq("business_id", business.id).order("description"),
  ]);
  const clients = (rawClients ?? []) as ClientOption[];
  const items = (rawItems ?? []) as ItemOption[];

  return (
    <AppShell
      active="/documents"
      eyebrow={business.name}
      businessName={business.name}
      businessLogoUrl={business.logo_url}
      title="New proforma"
      description="Choose a customer, add parts or services, and review UGX totals before saving."
    >
      {clients.length === 0 ? (
        <section className="surface-card max-w-2xl p-6 sm:p-8">
          <span className="inline-flex rounded-full border border-cyan/20 bg-cyan/10 px-3 py-1.5 text-[11px] font-bold text-cyan">One quick step first</span>
          <h2 className="mt-4 text-xl font-bold">Add your first customer</h2>
          <p className="mt-2 text-sm leading-6 text-secondary">A saved customer keeps their details ready for every proforma you prepare.</p>
          <Link href="/clients" className="button-primary mt-5">Open customers <span aria-hidden="true">→</span></Link>
        </section>
      ) : <ProformaForm clients={clients} items={items} />}
    </AppShell>
  );
}
