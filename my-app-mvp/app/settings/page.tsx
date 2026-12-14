import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import BusinessProfileForm, { type BusinessProfile } from "./business-profile-form";
import { getWorkspaceAccess, isManagerRole, requireAuthenticatedUser } from "@/lib/business";
import Link from "next/link";

export const instant = false;

export default async function SettingsPage() {
  const supabase = await createClient();
  const user = await requireAuthenticatedUser(supabase);
  const access = await getWorkspaceAccess(supabase, user.id);
  if (access && !isManagerRole(access.role)) {
    return (
      <AppShell
        active="/settings"
        businessName={access.business.name}
        businessLogoUrl={access.business.logo_url}
        eyebrow={access.business.name}
        title="Business profile"
        description="Business profile and payment settings are managed by company owners and managers."
      >
        <p role="status" className="surface-card max-w-3xl p-5 text-sm text-secondary">
          Your current role is {access.role}. Ask a company owner to change your role if you need to manage these settings.
        </p>
      </AppShell>
    );
  }
  const workspace = access?.business ?? null;
  const [{ data: profile, error: profileError }, { data: payments, error: paymentsError }] = workspace ? await Promise.all([
    supabase.from("businesses").select("*").eq("id", workspace.id).maybeSingle(),
    supabase.from("business_payment_settings").select("*").eq("business_id", workspace.id).maybeSingle(),
  ]) : [{ data: null, error: null }, { data: null, error: null }];
  const business = profile ? ({ ...profile, ...payments } as BusinessProfile) : null;
  const settingsLoadError = profileError?.message ?? paymentsError?.message ?? null;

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
        {settingsLoadError ? (
          <p role="alert" className="surface-card border border-danger/30 p-5 text-sm text-danger">
            Could not load the saved business settings: {settingsLoadError}
          </p>
        ) : <BusinessProfileForm initial={business} />}
      </div>
    </AppShell>
  );
}
