import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import BusinessProfileForm, { type BusinessProfile } from "./business-profile-form";
import { getWorkspaceAccess, isManagerRole, requireAuthenticatedUser } from "@/lib/business";
import Link from "next/link";

export const instant = false;

export default async function SettingsPage() {
  const supabase = await createClient();
  await requireAuthenticatedUser(supabase);
  const access = await getWorkspaceAccess(supabase);
  if (access && !isManagerRole(access.role)) redirect("/dashboard");
  const workspace = access?.business ?? null;
  const [{ data: profile }, { data: payments }] = workspace ? await Promise.all([
    supabase.from("businesses").select("*").eq("id", workspace.id).maybeSingle(),
    supabase.from("business_payment_settings").select("*").eq("business_id", workspace.id).maybeSingle(),
  ]) : [{ data: null }, { data: null }];
  const business = profile ? ({ ...profile, ...payments } as BusinessProfile) : null;

  return (
    <AppShell
      active="/settings"
      businessName={workspace?.name}
      businessLogoUrl={workspace?.logo_url}
      eyebrow="Workspace settings"
      title="Business profile"
      description="These details appear on every proforma, so customers know who prepared the estimate and how to pay."
    >
      <div className="max-w-3xl">
        {!workspace && <div className="surface-card mb-5 p-5"><h2 className="font-bold">Already have a company in Kito?</h2><p className="mt-1 text-sm text-secondary">Use your verified email to claim existing company data after an administrator authorizes the claim.</p><Link href="/claim-company" className="button-secondary mt-4 inline-flex">Link existing company</Link></div>}
        <BusinessProfileForm initial={business} />
      </div>
    </AppShell>
  );
}
