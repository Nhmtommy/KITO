import { redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceAccess, isManagerRole, requireAuthenticatedUser } from "@/lib/business";
import InviteForm from "./invite-form";
import MemberControls from "./member-controls";
import OfficeForm from "./office-form";
import PendingInvites from "./pending-invites";

export default async function TeamPage() {
  const supabase = await createClient();
  await requireAuthenticatedUser(supabase);
  const access = await getWorkspaceAccess(supabase);
  if (!access) redirect("/settings");
  if (!isManagerRole(access.role)) redirect("/dashboard");
  const [{ data: members }, { data: invites }, { data: audit }] = await Promise.all([
    supabase.from("business_members").select("user_id,email,role,created_at,business_member_offices(office_id,business_offices(name))").eq("business_id", access.business.id).order("created_at"),
    supabase.from("business_invites").select("id,invited_email,role,expires_at,accepted_at,revoked_at").eq("business_id", access.business.id).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }),
    supabase.from("security_audit_log").select("id,action,target_user_id,target_record_id,created_at").eq("business_id", access.business.id).order("created_at", { ascending: false }).limit(20),
  ]);
  return <AppShell active="/team" businessName={access.business.name} businessLogoUrl={access.business.logo_url} title="Team access" description="Manage company roles, office assignments, and invitations." eyebrow={access.business.name}>
    <div className="grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
      <section className="surface-card p-5 sm:p-6"><h2 className="text-lg font-bold">Company members</h2><p className="mt-1 text-sm text-secondary">Workers see only proformas they created in their assigned offices. Company managers can see all company records.</p><div className="mt-4 divide-y divide-border-subtle">{(members ?? []).map((member) => {
        const assignments = Array.isArray(member.business_member_offices) ? member.business_member_offices : [];
        const offices = assignments.flatMap((assignment) => { const office = Array.isArray(assignment.business_offices) ? assignment.business_offices[0] : assignment.business_offices; return office ? [office.name] : []; });
        return <div key={member.user_id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate font-semibold">{member.email || "No email"}</p><p className="mt-1 text-xs capitalize text-muted">{member.role} · {offices.join(", ") || "No office assigned"}</p></div><MemberControls userId={member.user_id} role={member.role} offices={access.offices} canChangeRole={access.role === "owner" && member.role !== "owner"} canRemove={member.role !== "owner" && (access.role === "owner" || member.role === "worker")} /></div>;
      })}</div></section>
      <div className="space-y-6"><section className="surface-card p-5 sm:p-6"><h2 className="text-lg font-bold">Company offices</h2><p className="mt-1 text-sm text-secondary">Workers assigned to an office can only open proformas they created in that office.</p><div className="mt-3 flex flex-wrap gap-2">{access.offices.map((office) => <span key={office.id} className="rounded-full border border-border-subtle px-3 py-1.5 text-xs font-semibold">{office.name}</span>)}</div><OfficeForm /></section><InviteForm offices={access.offices} canInviteManager={access.role === "owner"} /><section className="surface-card p-5 sm:p-6"><h2 className="text-lg font-bold">Pending invitations</h2><PendingInvites invitations={(invites ?? []) as Array<{ id: string; invited_email: string | null; role: string; expires_at: string }>} /></section><section className="surface-card p-5 sm:p-6"><h2 className="text-lg font-bold">Recent security activity</h2>{!audit?.length ? <p className="mt-3 text-sm text-muted">No recorded events yet.</p> : <ul className="mt-3 divide-y divide-border-subtle">{audit.map((entry) => <li key={entry.id} className="py-3"><p className="text-sm font-semibold">{entry.action.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted">{new Date(entry.created_at).toLocaleString()} {entry.target_record_id ? `· ${entry.target_record_id}` : ""}</p></li>)}</ul>}</section></div>
    </div>
  </AppShell>;
}
