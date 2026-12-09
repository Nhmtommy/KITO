import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import { getWorkspaceBusiness } from "@/lib/business";
import { formatMoney } from "@/lib/proforma";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const instant = false;

type Proforma = {
  id: string;
  number: string;
  status: string;
  total: number;
  created_at: string;
  client: { name: string }[] | { name: string } | null;
};

export default async function ProformasPage() {
  if (!isLocalWorkspaceEnabled()) redirect("/");

  let business: Awaited<ReturnType<typeof getWorkspaceBusiness>> = null;
  let proformas: Proforma[] = [];
  let unavailable = false;

  try {
    const supabase = await createClient();
    business = await getWorkspaceBusiness(supabase);
    if (business) {
      const result = await supabase
        .from("documents")
        .select("id, number, status, total, created_at, client:clients(name)")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false });
      if (result.error) throw result.error;
      proformas = (result.data ?? []) as Proforma[];
    }
  } catch {
    unavailable = true;
  }

  return (
    <AppShell
      active="/documents"
      eyebrow={business ? business.name : "Kito workspace"}
      title="Proformas"
      description="Browse your recent estimates and find any proforma saved in your workspace."
      action={business ? <Link href="/documents/new" className="button-primary">New proforma <span aria-hidden="true">↗</span></Link> : undefined}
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
          {proformas.length > 0 && (
            <section aria-labelledby="recent-proformas-heading" className="mb-6">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div><h2 id="recent-proformas-heading" className="text-base font-bold">Recent proformas</h2><p className="mt-1 text-xs text-muted">Your latest saved estimates</p></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {proformas.slice(0, 3).map((doc) => {
                  const client = Array.isArray(doc.client) ? doc.client[0] : doc.client;
                  return <Link key={doc.id} href={`/documents/${doc.id}`} className="surface-card surface-card-interactive min-w-0 p-4">
                    <div className="flex items-start justify-between gap-3"><span className="font-mono text-xs font-bold tabular-nums text-cyan">{doc.number}</span><span className="rounded-full border border-border-subtle bg-surface px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-secondary">{doc.status}</span></div>
                    <p className="mt-3 truncate text-sm font-semibold">{client?.name ?? "No customer"}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted"><span>{new Date(doc.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</span><span className="truncate font-mono font-semibold tabular-nums text-primary">{formatMoney(Number(doc.total))}</span></div>
                  </Link>;
                })}
              </div>
            </section>
          )}

          <section aria-labelledby="all-proformas-heading" className="surface-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-5 sm:px-6">
              <div><h2 id="all-proformas-heading" className="text-base font-bold">All proformas</h2><p className="mt-1 text-xs text-muted">{proformas.length.toLocaleString("en-UG")} saved {proformas.length === 1 ? "proforma" : "proformas"}</p></div>
              <Link href="/documents/new" className="text-xs font-bold text-accent transition hover:text-orange-300">Create new <span aria-hidden="true">↗</span></Link>
            </div>
            {proformas.length ? <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-surface/70 text-[10px] font-bold uppercase tracking-[0.15em] text-muted"><tr><th scope="col" className="px-6 py-3.5">Document</th><th scope="col" className="px-4 py-3.5">Customer</th><th scope="col" className="px-4 py-3.5">Date</th><th scope="col" className="px-6 py-3.5 text-right">Total</th><th scope="col" className="px-6 py-3.5">Status</th></tr></thead>
                <tbody>{proformas.map((doc) => {
                  const client = Array.isArray(doc.client) ? doc.client[0] : doc.client;
                  return <tr key={doc.id} className="border-t border-border-subtle transition hover:bg-hover/25">
                    <td className="px-6 py-4"><Link href={`/documents/${doc.id}`} className="font-mono text-xs font-semibold tabular-nums text-cyan hover:text-sky-300">{doc.number}</Link></td>
                    <td className="px-4 py-4 font-semibold text-primary">{client?.name ?? "—"}</td>
                    <td className="px-4 py-4 text-xs text-secondary">{new Date(doc.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</td>
                    <td className="px-6 py-4 text-right font-mono text-xs font-semibold tabular-nums">{formatMoney(Number(doc.total))}</td>
                    <td className="px-6 py-4"><span className="inline-flex rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-secondary">{doc.status}</span></td>
                  </tr>;
                })}</tbody>
              </table>
            </div> : <div className="px-6 py-12 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-xl text-accent">↗</div><h3 className="mt-4 text-sm font-bold">No proformas yet</h3><p className="mt-2 text-xs text-muted">Create your first estimate to see it here.</p><Link href="/documents/new" className="button-primary mt-5">Create a proforma</Link></div>}
          </section>
        </>
      )}
    </AppShell>
  );
}
