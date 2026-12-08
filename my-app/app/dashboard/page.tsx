import Link from "next/link";
import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { getWorkspaceBusiness } from "@/lib/business";
import { formatMoney } from "@/lib/proforma";

export const instant = false;

type RecentDocument = {
  id: string;
  number: string;
  status: string;
  total: number;
  created_at: string;
  client: { name: string }[] | { name: string } | null;
};

export default async function DashboardPage() {
  if (!isLocalWorkspaceEnabled()) redirect("/");

  let business: Awaited<ReturnType<typeof getWorkspaceBusiness>> = null;
  let recentDocuments: RecentDocument[] = [];
  let documentCount = 0;
  let customerCount = 0;
  let workspaceUnavailable = false;

  try {
    const supabase = await createClient();
    business = await getWorkspaceBusiness(supabase);
    if (business) {
      const [documentsResult, customersResult] = await Promise.all([
        supabase
          .from("documents")
          .select("id, number, status, total, created_at, client:clients(name)", { count: "exact" })
          .eq("business_id", business.id)
          .order("created_at", { ascending: false })
          .limit(6),
        supabase
          .from("clients")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id),
      ]);
      if (documentsResult.error) throw documentsResult.error;
      if (customersResult.error) throw customersResult.error;
      recentDocuments = (documentsResult.data ?? []) as RecentDocument[];
      documentCount = documentsResult.count ?? recentDocuments.length;
      customerCount = customersResult.count ?? 0;
    }
  } catch {
    workspaceUnavailable = true;
  }

  const recentVolume = recentDocuments.reduce((sum, document) => sum + Number(document.total), 0);
  const latestDocument = recentDocuments[0];

  return (
    <AppShell
      active="/dashboard"
      eyebrow={business ? business.name : "Kito workspace"}
      title="Proforma overview"
      description="Prepare customer estimates, keep payment details close, and share clean proformas in a few steps."
      action={business ? <Link href="/documents/new" className="button-primary">New proforma <span aria-hidden="true">↗</span></Link> : undefined}
    >
      {workspaceUnavailable ? (
        <section role="alert" className="surface-card border border-amber-400/20 p-6 sm:p-8">
          <div className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-lg text-amber-300">!</span><div><h2 className="text-lg font-bold">Can’t connect to your workspace</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-secondary">Check the Supabase URL, server key, and internet connection in <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-primary">.env.local</code>, then retry.</p><Link href="/dashboard" className="button-secondary mt-5">Retry connection</Link></div></div>
        </section>
      ) : !business ? (
        <section className="relative overflow-hidden rounded-card border border-border-subtle bg-card p-6 shadow-card sm:p-9">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-accent/15 blur-3xl" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/80 px-3 py-1.5 text-[11px] font-semibold text-secondary"><span className="h-1.5 w-1.5 rounded-full bg-cyan"/> First-time setup</span>
            <h2 className="mt-5 text-2xl font-bold tracking-[-0.035em] sm:text-3xl">Make every proforma look like yours.</h2>
            <p className="mt-3 text-sm leading-6 text-secondary">Add your business name, address, phone, and mobile money details. Kito will place them on each print-ready proforma.</p>
            <Link href="/settings" className="button-primary mt-6">Set up business profile <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      ) : (
        <>
          <section className="surface-card relative overflow-hidden p-5 sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-cyan/10 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="grid h-12 w-12 place-items-center rounded-2xl border border-border-subtle bg-surface text-lg font-bold text-accent">{business.name.slice(0, 1).toUpperCase()}</div>
                <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Your business</p><h2 className="mt-1 text-lg font-bold tracking-tight">{business.name}</h2></div>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-success/20 bg-success/10 px-3 py-2 text-xs font-semibold text-emerald-300"><span className="h-2 w-2 rounded-full bg-success"/> Workspace connected</div>
            </div>
          </section>

          <section aria-label="Workspace summary" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard label="Proformas created" value={documentCount.toLocaleString("en-UG")} detail="All saved documents" icon="↗" accent="orange" />
            <MetricCard label="Saved customers" value={customerCount.toLocaleString("en-UG")} detail="Ready to use on a proforma" icon="◉" accent="cyan" />
            <MetricCard label="Recent volume" value={formatMoney(recentVolume)} detail="Combined total of the latest 6" icon="∑" accent="green" />
          </section>

          <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
            <section className="surface-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-5 sm:px-6">
                <div><h2 className="text-base font-bold">Recent proformas</h2><p className="mt-1 text-xs text-muted">The latest documents saved to your workspace</p></div>
                <Link href="/documents/new" className="text-xs font-bold text-accent transition hover:text-orange-300">Create new <span aria-hidden="true">↗</span></Link>
              </div>
              {recentDocuments.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-surface/70 text-[10px] font-bold uppercase tracking-[0.15em] text-muted"><tr><th scope="col" className="px-6 py-3.5">Document</th><th scope="col" className="px-4 py-3.5">Customer</th><th scope="col" className="px-4 py-3.5">Date</th><th scope="col" className="px-6 py-3.5 text-right">Total</th><th scope="col" className="px-6 py-3.5">Status</th></tr></thead>
                    <tbody>{recentDocuments.map((document) => {
                      const client = Array.isArray(document.client) ? document.client[0] : document.client;
                      return <tr key={document.id} className="border-t border-border-subtle transition hover:bg-hover/25">
                        <td className="px-6 py-4"><Link href={`/documents/${document.id}`} className="font-mono text-xs font-semibold tabular-nums text-cyan hover:text-sky-300">{document.number}</Link></td>
                        <td className="px-4 py-4 font-semibold text-primary">{client?.name ?? "—"}</td>
                        <td className="px-4 py-4 text-xs text-secondary">{new Date(document.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</td>
                        <td className="px-6 py-4 text-right font-mono text-xs font-semibold tabular-nums">{formatMoney(Number(document.total))}</td>
                        <td className="px-6 py-4"><span className="inline-flex rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-secondary">{document.status}</span></td>
                      </tr>;
                    })}</tbody>
                  </table>
                </div>
              ) : (
                <div className="px-6 py-12 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-xl text-accent">↗</div><h3 className="mt-4 text-sm font-bold">Your first proforma is one step away</h3><p className="mt-2 text-xs text-muted">Add a customer, then build a quote with VAT and mobile money details.</p><Link href="/clients" className="button-secondary mt-5">Add a customer</Link></div>
              )}
            </section>

            <aside className="surface-card relative overflow-hidden p-5 sm:p-6">
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-accent/10 blur-3xl" />
              <div className="relative">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-accent"><span className="h-1.5 w-1.5 rounded-full bg-accent"/> Workspace insight</p>
                {customerCount === 0 ? <><h2 className="mt-4 text-lg font-bold leading-snug">Save your first customer</h2><p className="mt-2 text-sm leading-6 text-secondary">Customer details are reused on every proforma, so you can get to the quote faster.</p><Link href="/clients" className="mt-5 inline-flex text-xs font-bold text-cyan hover:text-sky-300">Open customers <span className="ml-1">→</span></Link></> : !latestDocument ? <><h2 className="mt-4 text-lg font-bold leading-snug">Your customers are ready</h2><p className="mt-2 text-sm leading-6 text-secondary">Start a proforma and enter parts, labour, and VAT in one place.</p><Link href="/documents/new" className="mt-5 inline-flex text-xs font-bold text-cyan hover:text-sky-300">Create first proforma <span className="ml-1">→</span></Link></> : <><h2 className="mt-4 text-lg font-bold leading-snug">Latest document ready to share</h2><p className="mt-2 text-sm leading-6 text-secondary">{latestDocument.number} totals <span className="font-mono tabular-nums text-primary">{formatMoney(Number(latestDocument.total))}</span>. Open it to print or share on WhatsApp.</p><Link href={`/documents/${latestDocument.id}`} className="mt-5 inline-flex text-xs font-bold text-cyan hover:text-sky-300">View latest proforma <span className="ml-1">→</span></Link></>}
                <div className="mt-6 border-t border-border-subtle pt-4 text-[11px] leading-5 text-muted">Proformas are estimates, not tax invoices. Kito keeps that distinction visible on every printout.</div>
              </div>
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}

function MetricCard({ label, value, detail, icon, accent }: { label: string; value: string; detail: string; icon: string; accent: "orange" | "cyan" | "green" }) {
  const accentClass = { orange: "text-accent bg-accent/10", cyan: "text-cyan bg-cyan/10", green: "text-success bg-success/10" }[accent];
  return <article className="surface-card surface-card-interactive min-w-0 p-5 sm:p-6">
    <div className="flex items-start justify-between gap-3"><p className="text-xs font-semibold text-secondary">{label}</p><span aria-hidden="true" className={`grid h-9 w-9 place-items-center rounded-xl font-mono text-sm ${accentClass}`}>{icon}</span></div>
    <p className="mt-5 truncate font-mono text-2xl font-bold tracking-tight tabular-nums text-primary">{value}</p>
    <p className="mt-2 text-[11px] text-muted">{detail}</p>
  </article>;
}
