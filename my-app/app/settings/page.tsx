import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import BusinessProfileForm, { type BusinessProfile } from "./business-profile-form";
import { getWorkspaceBusiness } from "@/lib/business";

export const instant = false;

export default async function SettingsPage() {
  if (!isLocalWorkspaceEnabled()) redirect("/");
  const supabase = await createClient();
  const workspace = await getWorkspaceBusiness(supabase);
  const { data } = workspace
    ? await supabase.from("businesses").select("*").eq("id", workspace.id).maybeSingle()
    : { data: null };
  const business = (data as BusinessProfile | null) ?? null;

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
        <BusinessProfileForm initial={business} />
      </div>
    </AppShell>
  );
}
