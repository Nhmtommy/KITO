"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MemberControls({ userId, role, offices, canChangeRole, canRemove }: { userId: string; role: string; offices: Array<{ id: string; name: string }>; canChangeRole: boolean; canRemove: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function patch(data: Record<string, string>) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/team/members/${userId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json() as { error?: string };
      if (!response.ok) setError(result.error ?? "Could not update member."); else router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!window.confirm("Remove this person from the company? Their existing work remains, but access ends immediately.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/team/members/${userId}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) setError(result.error ?? "Could not remove member."); else router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex flex-wrap items-center justify-end gap-2">{canChangeRole && <select disabled={busy} aria-label="Member role" value={role} onChange={(event) => void patch({ role: event.target.value })} className="field-control !min-h-9 !w-auto !py-1 text-xs"><option value="worker">Worker</option><option value="manager">Manager</option></select>}{role !== "owner" && <select disabled={busy} aria-label="Member office" onChange={(event) => void patch({ officeId: event.target.value })} className="field-control !min-h-9 !w-auto !max-w-36 !py-1 text-xs" defaultValue=""><option value="" disabled>Assign office</option>{offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}</select>}{canRemove && <button type="button" disabled={busy} onClick={() => void remove()} className="button-secondary !min-h-9 !px-2.5 text-xs">Remove</button>}{error && <p role="alert" className="basis-full text-right text-xs text-danger">{error}</p>}</div>;
}
