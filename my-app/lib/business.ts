import { isLocalWorkspaceEnabled } from "@/lib/supabase/server";

type WorkspaceBusiness = { id: string; name: string; logo_url: string | null };
export type WorkspaceAccess = {
  business: WorkspaceBusiness;
  role: "admin" | "worker";
};

export async function getAuthenticatedUserId(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
): Promise<string | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error?.name === "AuthSessionMissingError") return null;
  if (error) throw new Error("Could not verify the Supabase session.");
  const subject = data?.claims?.sub;
  return typeof subject === "string" ? subject : null;
}

export async function getWorkspaceAccess(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
): Promise<WorkspaceAccess | null> {
  if (isLocalWorkspaceEnabled()) {
    let query = supabase.from("businesses").select("id, name, logo_url");
    const configuredId = process.env.KITO_WORKSPACE_BUSINESS_ID;
    if (configuredId) query = query.eq("id", configuredId);
    else query = query.order("created_at", { ascending: true }).limit(1);

    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Could not load the local business workspace: ${error.message}`);
    const business = (data as WorkspaceBusiness | null) ?? null;
    return business ? { business, role: "admin" } : null;
  }

  // RLS limits this query to the signed-in user's company memberships.
  const { data: membership, error: membershipError } = await supabase
    .from("business_members")
    .select("business_id, role")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (membershipError) throw new Error(`Could not load company membership: ${membershipError.message}`);
  if (!membership) return null;

  const { data, error } = await supabase
    .from("businesses")
    .select("id, name, logo_url")
    .eq("id", membership.business_id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the company profile: ${error.message}`);
  const business = (data as WorkspaceBusiness | null) ?? null;
  if (!business) return null;
  return { business, role: membership.role === "admin" ? "admin" : "worker" };
}

export async function getWorkspaceBusiness(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
): Promise<WorkspaceBusiness | null> {
  const access = await getWorkspaceAccess(supabase);
  return access?.business ?? null;
}
