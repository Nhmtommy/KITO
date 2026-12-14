"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Invitation = { id: string; invited_email: string | null; role: string; expires_at: string };
export default function PendingInvites({ invitations }: { invitations: Invitation[] }) {
  const router = useRouter(); const [error, setError] = useState(""); const [busyId, setBusyId] = useState("");
  async function revoke(id: string) {
    setBusyId(id); setError("");
    const response = await fetch(`/api/team/invitations/${id}`, { method: "DELETE" });
    const result = await response.json() as { error?: string };
    if (!response.ok) setError(result.error ?? "Could not revoke invitation."); else router.refresh();
    setBusyId("");
  }
  if (!invitations.length) return <p className="mt-3 text-sm text-muted">No pending invitations.</p>;
  return <><ul className="mt-3 divide-y divide-border-subtle">{invitations.map((invite) => <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="break-all text-sm font-semibold">{invite.invited_email}</p><p className="mt-1 text-xs capitalize text-muted">{invite.role} · expires {new Date(invite.expires_at).toLocaleDateString()}</p></div><button className="button-secondary !min-h-9 text-xs" type="button" disabled={busyId === invite.id} onClick={() => void revoke(invite.id)}>{busyId === invite.id ? "Revoking…" : "Revoke"}</button></li>)}</ul>{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}</>;
}
