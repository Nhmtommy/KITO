import Link from "next/link";
import { connection } from "next/server";
import AppShell from "@/app/components/app-shell";
import WorkspaceActions from "@/app/components/workspace-actions";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceAccess, requireAuthenticatedUser, type WorkspaceAccess } from "@/lib/business";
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
  await connection();
  const supabase = await createClient();
  await requireAuthenticatedUser(supabase);

  let access: WorkspaceAccess | null = null;
  let business: WorkspaceAccess["business"] | null = null;
  let recentDocuments: RecentDocument[] = [];
  let workspaceUnavailable = false;
  let workspaceErrorMessage = "";

  try {
    access = await getWorkspaceAccess(supabase);
    business = access?.business ?? null;
    if (business) {
      const documentsResult = await supabase
        .from("documents")
        .select("id, number, status, total, created_at, client:clients!documents_business_client_fkey(name)")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .limit(6);
      if (documentsResult.error) throw new Error(`Proforma query failed: ${documentsResult.error.message} (code ${documentsResult.error.code || "unknown"})`);
      recentDocuments = (documentsResult.data ?? []) as RecentDocument[];
    }
  } catch (error) {
    const errorObject = typeof error === "object" && error !== null ? error as Record<string, unknown> : null;
    const message = error instanceof Error ? error.message : typeof errorObject?.message === "string" ? errorObject.message : String(error);
    const code = typeof errorObject?.code === "string" ? ` · code ${errorObject.code}` : "";
    const details = typeof errorObject?.details === "string" ? ` · ${errorObject.details}` : "";
    const hint = typeof errorObject?.hint === "string" ? ` · hint: ${errorObject.hint}` : "";
    workspaceErrorMessage = `${message}${code}${details}${hint}`;
    console.error(`[dashboard] Failed to load the proforma overview: ${workspaceErrorMessage}`);
    workspaceUnavailable = true;
  }

  return (
    <AppShell
      active="/dashboard"
      eyebrow={business ? business.name : "Kito workspace"}
      businessName={business?.name}
      businessLogoUrl={business?.logo_url}
      title="Proforma overview"
      description="Prepare customer estimates, keep payment details close, and share clean proformas in a few steps."
      action={business && access?.role !== "platform_admin" ? <WorkspaceActions /> : undefined}
    >
      {workspaceUnavailable ? (
        <section role="alert" className="surface-card border border-amber-400/20 p-6 sm:p-8">
          <div className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-lg text-amber-300">!</span><div><h2 className="text-lg font-bold">Can’t load your workspace</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-secondary">Kito reached the app, but could not load the workspace data. Retry once. If it happens again, check the development server terminal for the database error.</p>{process.env.NODE_ENV !== "production" && workspaceErrorMessage && <p className="mt-3 max-w-2xl break-words rounded-lg border border-border-subtle bg-surface p-3 font-mono text-xs text-secondary">Details: {workspaceErrorMessage}</p>}<Link href="/dashboard" className="button-secondary mt-5">Retry connection</Link></div></div>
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
          <section className="surface-card p-5 sm:p-7">
            <p className="text-xs font-semibold text-accent">Your business</p>
            <h2 className="mt-2 text-xl font-bold tracking-tight">{business.name}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-secondary">Create a clear estimate for a customer, then print it or share it on WhatsApp.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/documents/new" className="button-primary">Create a proforma</Link>
              <Link href="/clients?new=1" className="button-secondary">Add a customer</Link>
            </div>
          </section>

          <section className="mt-7">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div><h2 className="text-base font-bold">Recent proformas</h2><p className="mt-1 text-xs text-muted">Your latest saved estimates</p></div>
              <Link href="/documents" className="text-xs font-semibold text-cyan hover:underline">View all</Link>
            </div>
            {recentDocuments.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {recentDocuments.map((document) => {
                  const client = Array.isArray(document.client) ? document.client[0] : document.client;
                  return <Link key={document.id} href={`/documents/${document.id}`} className="surface-card surface-card-interactive min-w-0 p-4">
                    <span className="font-mono text-xs font-bold tabular-nums text-cyan">{document.number}</span>
                    <p className="mt-3 truncate text-sm font-semibold">{client?.name ?? "No customer"}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted"><span>{new Date(document.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</span><span className="truncate font-mono font-semibold tabular-nums text-primary">{formatMoney(Number(document.total))}</span></div>
                  </Link>;
                })}
              </div>
            ) : (
              <p className="surface-card px-5 py-8 text-sm text-secondary">No proformas yet. Create your first one to get started.</p>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}
