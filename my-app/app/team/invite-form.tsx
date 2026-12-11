"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function InviteForm({ offices, canInviteManager }: { offices: Array<{ id: string; name: string }>; canInviteManager: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("worker");
  const [officeId, setOfficeId] = useState(offices[0]?.id ?? "");
  const [inviteUrl, setInviteUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError(""); setInviteUrl("");
    try {
      const response = await fetch("/api/team/invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, role, officeId }) });
      const result = await response.json() as { error?: string; invitationUrl?: string; authInviteSent?: boolean };
      if (!response.ok || !result.invitationUrl) throw new Error(result.error ?? "Could not create invitation.");
      setInviteUrl(result.invitationUrl); setEmail(""); setError(result.authInviteSent ? "Supabase sent an account invitation email. Share this Kito link with them as well." : "Copy and share this Kito invitation link. They must sign in with the invited email."); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not create invitation."); }
    finally { setLoading(false); }
  }
  return <div className="surface-card p-5 sm:p-6"><h2 className="text-lg font-bold">Invite a teammate</h2><p className="mt-1 text-sm text-secondary">Invitations expire after seven days and can only be accepted by the invited email address.</p><form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-semibold text-secondary sm:col-span-2">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field-control" placeholder="worker@company.com" /></label><label className="grid gap-1 text-sm font-semibold text-secondary">Role<select className="field-control" value={role} onChange={(e) => setRole(e.target.value)}><option value="worker">Worker</option>{canInviteManager && <option value="manager">Manager</option>}</select></label><label className="grid gap-1 text-sm font-semibold text-secondary">Office<select className="field-control" required value={officeId} onChange={(e) => setOfficeId(e.target.value)}>{offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}</select></label><button disabled={loading || !offices.length} className="button-primary sm:col-span-2">{loading ? "Creating invitation…" : "Create invitation"}</button></form>{error && <p role="status" className="mt-3 text-sm text-secondary">{error}</p>}{inviteUrl && <div className="mt-4 rounded-lg border border-border-subtle p-3"><p className="text-sm font-semibold">Invitation link</p><p className="mt-1 break-all text-xs text-secondary">{inviteUrl}</p><button className="button-secondary mt-3" type="button" onClick={() => navigator.clipboard.writeText(inviteUrl)}>Copy invitation link</button></div>}</div>;
}
