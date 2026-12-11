import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import { getWorkspaceAccess, requireAuthenticatedUser, type WorkspaceAccess } from "@/lib/business";
import { formatMoney, formatProformaStatus } from "@/lib/proforma";
import { createClient } from "@/lib/supabase/server";
import ProformaFilters, { type ProformaFiltersValue } from "./proforma-filters";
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

export default async function ProformasPage({ searchParams }: PageProps<"/documents">) {
  const supabase = await createClient();
  await requireAuthenticatedUser(supabase);
  const rawSearch = await searchParams;
  const filters: ProformaFiltersValue = {
    by: one(rawSearch.by),
    from: one(rawSearch.from),
    to: one(rawSearch.to),
    customer: one(rawSearch.customer),
    registration: one(rawSearch.registration),
    minTotal: one(rawSearch.minTotal),
    maxTotal: one(rawSearch.maxTotal),
  };

  let access: WorkspaceAccess | null = null;
  let business: WorkspaceAccess["business"] | null = null;
  let proformas: Proforma[] = [];
  let customers: { id: string; name: string }[] = [];
  let unavailable = false;

  try {
    access = await getWorkspaceAccess(supabase);
    business = access?.business ?? null;
    if (business) {
      let query = supabase
        .from("documents")
        .select("id, number, status, total, created_at, registration_number, client:clients!documents_business_client_fkey(name)")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false });

      if (filters.by === "date") {
        if (filters.from) query = query.gte("created_at", `${filters.from}T00:00:00.000Z`);
        if (filters.to) query = query.lte("created_at", `${filters.to}T23:59:59.999Z`);
      } else if (filters.by === "customer" && filters.customer) query = query.eq("client_id", filters.customer);
      else if (filters.by === "registration" && filters.registration) query = query.ilike("registration_number", `%${filters.registration}%`);
      else if (filters.by === "total") {
        const minTotal = parseAmount(filters.minTotal);
        const maxTotal = parseAmount(filters.maxTotal);
        if (minTotal !== null) query = query.gte("total", minTotal);
        if (maxTotal !== null) query = query.lte("total", maxTotal);
      }
      const [result, customerResult] = await Promise.all([
        query,
        supabase.from("clients").select("id, name").eq("business_id", business.id).order("name"),
      ]);
      if (result.error) throw result.error;
      if (customerResult.error) throw customerResult.error;
      proformas = (result.data ?? []) as Proforma[];
      customers = customerResult.data ?? [];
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
      description="Find proformas by date, customer, vehicle registration, or grand total."
      action={business && access?.role !== "platform_admin" ? <Link href="/documents/new" className="button-primary">New proforma <span aria-hidden="true">↗</span></Link> : undefined}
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
        <>
          <p className="mb-4 text-sm text-secondary">Need to see how a longer document prints? <Link href="/documents/example" className="font-semibold text-cyan hover:underline">View the two-page proforma example</Link>.</p>
          <ProformaFilters customers={customers} values={filters} />
          {proformas.length > 0 && (
            <section aria-labelledby="recent-proformas-heading" className="mb-6">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div><h2 id="recent-proformas-heading" className="text-base font-bold">Recent proformas</h2><p className="mt-1 text-xs text-muted">Your latest saved estimates</p></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {proformas.slice(0, 3).map((doc) => {
                  const client = Array.isArray(doc.client) ? doc.client[0] : doc.client;
                  return <Link key={doc.id} href={`/documents/${doc.id}`} className="surface-card surface-card-interactive min-w-0 p-4">
                    <div className="flex items-start justify-between gap-3"><span className="font-mono text-xs font-bold tabular-nums text-cyan">{doc.number}</span><span className="rounded-full border border-border-subtle bg-surface px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-secondary">{formatProformaStatus(doc.status)}</span></div>
                    <p className="mt-3 truncate text-sm font-semibold">{client?.name ?? "No customer"}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted"><span>{new Date(doc.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</span><span className="truncate font-mono font-semibold tabular-nums text-primary">{formatMoney(Number(doc.total))}</span></div>
                  </Link>;
                })}
              </div>
            </section>
          )}

          <p className="mb-4 text-xs text-muted">Showing {proformas.length.toLocaleString("en-UG")} matching {proformas.length === 1 ? "proforma" : "proformas"}.</p>
          <ProformaStatusSection title="Pending proformas" documents={proformas.filter((doc) => ["draft", "sent", "viewed"].includes(doc.status))} empty="No pending proformas match these filters." />
          <ProformaStatusSection title="Confirmed proformas" documents={proformas.filter((doc) => ["accepted", "converted"].includes(doc.status))} empty="No confirmed proformas match these filters." />
          <ProformaStatusSection title="All proformas" documents={proformas} empty="No proformas match these filters." />
          {proformas.length === 0 && <section className="surface-card mt-5 px-6 py-12 text-center"><h2 className="text-sm font-bold">No matching proformas</h2><p className="mt-2 text-xs text-muted">Try changing or clearing your search filters.</p></section>}
        </>
      )}
    </AppShell>
  );
}

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

function parseAmount(value?: string) {
  if (!value || !/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}


