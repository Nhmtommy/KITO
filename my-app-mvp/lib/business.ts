import "server-only";

import { cache } from "react";
import type { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
export type BusinessRole = "owner" | "manager" | "worker" | "platform_admin";
export type WorkspaceBusiness = { id: string; name: string; logo_url: string | null };
export type WorkspaceOffice = { id: string; name: string };
export type WorkspaceAccess = {
  business: WorkspaceBusiness;
  role: BusinessRole;
  offices: WorkspaceOffice[];
  office: WorkspaceOffice;
};

export const getAuthenticatedUser = cache(async (supabase: SupabaseServerClient) => {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

export async function getAuthenticatedUserId(supabase: SupabaseServerClient): Promise<string | null> {
  return (await getAuthenticatedUser(supabase))?.id ?? null;
}

export async function requireAuthenticatedUser(supabase: SupabaseServerClient) {
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login");
  return user;
}

export const getWorkspaceBusinesses = cache(async (supabase: SupabaseServerClient, knownUserId?: string | null) => {
  const userId = knownUserId === undefined ? await getAuthenticatedUserId(supabase) : knownUserId;
  if (!userId) return [];
  const { data: platformAdmin, error: platformAdminError } = await supabase.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (platformAdminError) throw new Error(`Could not verify platform administrator access: ${platformAdminError.message}`);
  if (platformAdmin) {
    const { data: allBusinesses, error: allBusinessesError } = await supabase.from("businesses").select("id,name,logo_url").order("name");
    if (allBusinessesError) throw new Error(`Could not load company profiles: ${allBusinessesError.message}`);
    return (allBusinesses ?? []).map((business) => ({ ...business, role: "platform_admin" as BusinessRole }));
  }
  const { data: memberships, error } = await supabase
    .from("business_members")
    .select("business_id, role, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load company memberships: ${error.message}`);
  if (!memberships?.length) return [];
  // Legacy accounts may still have memberships in multiple companies before
  // the one-company database constraint is applied. Keep the app usable while
  // exposing only one tenant, and honor a previously selected authorized one.
  const cookieStore = await cookies();
  const preferredBusinessId = cookieStore.get("kito-active-business")?.value;
  const selectedMembership = memberships.find((membership) => membership.business_id === preferredBusinessId) ?? memberships[0];
  const visibleMemberships = [selectedMembership];
  const ids = visibleMemberships.map((membership) => membership.business_id);
  const { data: businesses, error: businessError } = await supabase
    .from("businesses")
    .select("id, name, logo_url")
    .in("id", ids);
  if (businessError) throw new Error(`Could not load company profiles: ${businessError.message}`);

  return visibleMemberships.flatMap((membership) => {
    const business = businesses?.find((candidate) => candidate.id === membership.business_id);
    return business ? [{ ...business, role: membership.role as BusinessRole }] : [];
  });
});

export const getWorkspaceAccess = cache(async (supabase: SupabaseServerClient, knownUserId?: string | null): Promise<WorkspaceAccess | null> => {
  const workspaces = await getWorkspaceBusinesses(supabase, knownUserId);
  if (!workspaces.length) return null;
  const cookieStore = await cookies();
  const preferredBusinessId = cookieStore.get("kito-active-business")?.value;
  const selected = workspaces.find((workspace) => workspace.id === preferredBusinessId) ?? workspaces[0];
  const officeQuery = selected.role === "owner" || selected.role === "manager" || selected.role === "platform_admin"
    ? supabase.from("business_offices").select("id, name").eq("business_id", selected.id)
    : supabase.from("business_member_offices").select("office_id, business_offices(id, name)")
      .eq("business_id", selected.id).eq("user_id", knownUserId ?? await getAuthenticatedUserId(supabase));
  const { data: memberships, error: officeError } = await officeQuery;
  if (officeError) throw new Error(`Could not load office access: ${officeError.message}`);

  const offices = (memberships ?? []).flatMap((membership) => {
    if ("business_offices" in membership) {
      const office = Array.isArray(membership.business_offices) ? membership.business_offices[0] : membership.business_offices;
      return office ? [{ id: office.id, name: office.name }] : [];
    }
    return [{ id: membership.id, name: membership.name }];
  });
  if (!offices.length) return null;
  const preferredOfficeId = cookieStore.get("kito-active-office")?.value;
  const office = offices.find((candidate) => candidate.id === preferredOfficeId) ?? offices[0];
  return {
    business: { id: selected.id, name: selected.name, logo_url: selected.logo_url },
    role: selected.role,
    offices,
    office,
  };
});

export const getWorkspaceBusiness = cache(async (supabase: SupabaseServerClient, knownUserId?: string | null): Promise<WorkspaceBusiness | null> => {
  const access = await getWorkspaceAccess(supabase, knownUserId);
  return access?.business ?? null;
});

export function isManagerRole(role: string | undefined | null) {
  return role === "owner" || role === "manager";
}
