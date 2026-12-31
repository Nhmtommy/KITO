import Link from "next/link";
import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { requireAuthenticatedUser } from "@/lib/business";
import AdminSectionNav from "../admin-section-nav";
import { projectFlows } from "./flow-data";

export default async function PlatformProjectFlowsPage({
  searchParams,
}: PageProps<"/platform-admin/flows">) {
  const supabase = await createClient();
  const user = await requireAuthenticatedUser(supabase);
  const { data: admin } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!admin) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const selectedFlow = projectFlows.find((flow) => flow.id === params.flow) ?? projectFlows[0];

  return (
    <AppShell
      active="/platform-admin"
      eyebrow="Platform administration"
      title="Project flows"
      description="Explore the application architecture and the main user, data, and administration paths."
    >
      <AdminSectionNav active="flows" />

      <section className="surface-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent">Project map</p>
            <h2 className="mt-2 text-lg font-bold">Choose a flow to inspect</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-secondary">
              These diagrams are based on the current project source. Select a topic to open its interactive view.
            </p>
          </div>
          <span className="rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-muted">
            {projectFlows.length} diagrams
          </span>
        </div>

        <nav aria-label="Project flow diagrams" className="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {projectFlows.map((flow) => {
            const selected = flow.id === selectedFlow.id;
            return (
              <Link
                key={flow.id}
                href={`/platform-admin/flows?flow=${flow.id}`}
                prefetch={false}
                aria-current={selected ? "page" : undefined}
                className={`surface-card-interactive rounded-xl border p-3.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  selected
                    ? "border-border-active bg-accent/10"
                    : "border-border-subtle bg-card hover:border-border-active"
                }`}
              >
                <span className={`block text-sm font-bold ${selected ? "text-accent" : "text-primary"}`}>
                  {flow.label}
                </span>
                <span className="mt-1 block text-xs leading-5 text-secondary">{flow.description}</span>
              </Link>
            );
          })}
        </nav>
      </section>

      <section className="surface-card mt-5 overflow-hidden p-2 sm:p-3" aria-labelledby="selected-flow-title">
        <div className="flex flex-wrap items-start justify-between gap-3 px-3 pb-3 pt-2 sm:px-4">
          <div>
            <h2 id="selected-flow-title" className="text-base font-bold">{selectedFlow.label}</h2>
            <p className="mt-1 text-sm text-secondary">{selectedFlow.description}</p>
          </div>
          <Link href="/platform-admin" className="button-secondary !min-h-9 !px-3 text-xs">
            Back to admin overview
          </Link>
        </div>
        <iframe
          key={selectedFlow.id}
          title={`${selectedFlow.label} interactive diagram`}
          src={`/api/platform-admin/project-flows/${selectedFlow.id}`}
          sandbox="allow-scripts allow-forms allow-downloads allow-popups"
          referrerPolicy="no-referrer"
          loading="eager"
          className="h-[min(76vh,980px)] min-h-[520px] w-full rounded-xl border border-border-subtle bg-surface sm:min-h-[640px]"
        />
      </section>
    </AppShell>
  );
}
