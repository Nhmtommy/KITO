import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import WorkspaceActions from "@/app/components/workspace-actions";
import { getWorkspaceAccess, requireAuthenticatedUser, type WorkspaceAccess } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import ProformaStatusSection from "./proforma-status-section";

export const instant = false;

type Proforma = {
  id: string;
  number: string;
  status: string;
  total: number;
  created_at: string;
  registration_number: string | null;
  client: { name: string }[] | { name: string } | null;
};

export default async function ProformasPage() {
  const supabase = await createClient();
  await requireAuthenticatedUser(supabase);

  let access: WorkspaceAccess | null = null;
  let business: WorkspaceAccess["business"] | null = null;
  let proformas: Proforma[] = [];
  let unavailable = false;

  try {
    access = await getWorkspaceAccess(supabase);
    business = access?.business ?? null;
    if (business) {
      const { data, error } = await supabase
        .from("documents")
        .select("id, number, status, total, created_at, registration_number, client:clients!documents_business_client_fkey(name)")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      proformas = (data ?? []) as Proforma[];
    }
  } catch {
    unavailable = true;
  }

  return (
    <AppShell
      active="/documents"
      eyebrow={business ? business.name : "Kito workspace"}
      businessName={business?.name}
      businessLogoUrl={business?.logo_url}
      title="Proformas"
      description="Create estimates for customers and find the ones you have saved."
      action={business && access?.role !== "platform_admin" ? <WorkspaceActions /> : undefined}
    >
      {unavailable ? (
        <section role="alert" className="surface-card border border-amber-400/20 p-6 sm:p-8">
          <h2 className="text-lg font-bold">Can’t connect to your workspace</h2>
          <p className="mt-2 text-sm leading-6 text-secondary">Check the Supabase URL, server key, and internet connection in <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-primary">.env.local</code>, then retry.</p>
          <Link href="/documents" className="button-secondary mt-5">Retry connection</Link>
        </section>
      ) : !business ? (
        <section className="surface-card p-6 sm:p-8">
          <h2 className="text-lg font-bold">Set up your business first</h2>
          <p className="mt-2 text-sm leading-6 text-secondary">Add your business profile before creating proformas.</p>
          <Link href="/settings" className="button-primary mt-5">Set up business profile</Link>
        </section>
      ) : (
        <ProformaStatusSection title="Your proformas" documents={proformas} empty="Your saved proformas will appear here." />
      )}
    </AppShell>
  );
}
