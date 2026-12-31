import { redirect } from "next/navigation";
import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuthenticatedUser } from "@/lib/business";
import SuspensionControl from "./suspension-control";
import AdminSectionNav from "./admin-section-nav";

export default async function PlatformAdminPage() {
  const supabase = await createClient();
  const user = await requireAuthenticatedUser(supabase);
  const { data: admin } = await supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/dashboard");
  const [{ data: businesses }, { data: userPage }, { data: audit }, { data: paymentSettings }, { data: platformAdmins }] = await Promise.all([
    supabase.from("businesses").select("id,name,tin,address,phone,email,created_at,suspended_at").order("created_at", { ascending: false }),
    createAdminClient().auth.admin.listUsers({ page: 1, perPage: 100 }),
    supabase.from("security_audit_log").select("id,business_id,action,target_user_id,target_record_id,created_at").order("created_at", { ascending: false }).limit(50),
    supabase.from("business_payment_settings").select("business_id,bank_name,bank_branch,bank_account,swift_code,momo_mtn_code,momo_airtel_code"),
    supabase.from("platform_admins").select("user_id"),
  ]);
  const { data: memberships } = await supabase.from("business_members").select("business_id,user_id,email,role").order("created_at");
  const users = userPage.users ?? [];
  return <AppShell active="/platform-admin" eyebrow="Platform administration" title="Platform overview" description="Manage company availability and inspect account and membership records. Passwords are never visible; users can recover access through secure reset links.">
    <AdminSectionNav active="overview" />
    <section className="surface-card p-5 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold">Companies</h2><p className="mt-1 text-sm text-secondary">{businesses?.length ?? 0} companies · {users.length} accounts loaded</p></div><p className="text-xs text-muted">Account listing is limited to the first 100 users.</p></div><div className="mt-4 divide-y divide-border-subtle">{(businesses ?? []).map((business) => { const owners = (memberships ?? []).filter((member) => member.business_id === business.id && member.role === "owner"); const payments = paymentSettings?.find((entry) => entry.business_id === business.id); const protectedCompany = (memberships ?? []).some((member) => member.business_id === business.id && (platformAdmins ?? []).some((platformAdmin) => platformAdmin.user_id === member.user_id)); return <article key={business.id} className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-start"><div className="min-w-0"><p className="font-semibold">{business.name}</p><p className="mt-1 text-xs text-muted">TIN {business.tin || "—"} · Owner {owners.map((owner) => owner.email).join(", ") || "unclaimed"} · {business.suspended_at ? "Suspended" : "Active"}</p>{owners.length === 0 && <Link href={`/claim-company?businessId=${encodeURIComponent(business.id)}`} className="mt-2 inline-flex text-sm font-semibold text-accent hover:underline">Claim existing company →</Link>}<p className="mt-1 text-xs text-muted">{business.address} · {business.phone}{business.email ? ` · ${business.email}` : ""}</p>{payments && <p className="mt-1 break-words text-xs text-muted">Payment settings: {[payments.bank_name, payments.bank_branch, payments.bank_account, payments.swift_code, payments.momo_mtn_code, payments.momo_airtel_code].filter(Boolean).join(" · ") || "Not configured"}</p>}</div><SuspensionControl id={business.id} suspended={Boolean(business.suspended_at)} protectedCompany={protectedCompany} /></article>; })}</div></section>
    <section className="surface-card mt-6 p-5 sm:p-6"><h2 className="text-lg font-bold">Accounts</h2><p className="mt-1 text-sm text-secondary">Identity and membership metadata only. Supabase stores password hashes and does not return plaintext passwords. Platform administrator accounts are protected from suspension.</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{users.map((account) => { const membershipsForUser = (memberships ?? []).filter((member) => member.email.toLowerCase() === account.email?.toLowerCase()); const isPlatformAdmin = (platformAdmins ?? []).some((platformAdmin) => platformAdmin.user_id === account.id); return <div key={account.id} className="rounded-lg border border-border-subtle p-3"><p className="break-all text-sm font-semibold">{account.email || "No email"}</p><p className="mt-1 text-xs text-muted">{isPlatformAdmin ? "Platform administrator · protected from suspension" : membershipsForUser.map((member) => `${member.role} · ${(businesses ?? []).find((business) => business.id === member.business_id)?.name ?? "Company"}`).join("; ") || "No company memberships"}</p></div>; })}</div></section>
    <section className="surface-card mt-6 p-5 sm:p-6"><h2 className="text-lg font-bold">Recent security audit</h2><div className="mt-4 divide-y divide-border-subtle">{(audit ?? []).map((entry) => <div key={entry.id} className="py-3"><p className="text-sm font-semibold">{entry.action.replaceAll("_", " ")} · {(businesses ?? []).find((business) => business.id === entry.business_id)?.name ?? "Platform"}</p><p className="mt-1 break-all text-xs text-muted">{new Date(entry.created_at).toLocaleString()} {entry.target_user_id ? `· user ${entry.target_user_id}` : ""} {entry.target_record_id ? `· ${entry.target_record_id}` : ""}</p></div>)}</div></section>
  </AppShell>;
}
