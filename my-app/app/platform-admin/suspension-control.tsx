"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SuspensionControl({ id, suspended, protectedCompany = false }: { id: string; suspended: boolean; protectedCompany?: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function toggle() {
    setBusy(true); setError("");
    const response = await fetch(`/api/platform-admin/businesses/${id}/suspension`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ suspended: !suspended }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) setError(result.error ?? "Could not update company."); else router.refresh();
    setBusy(false);
  }
  return <div className="text-right"><button className="button-secondary !min-h-9 text-xs" type="button" disabled={busy || (protectedCompany && !suspended)} onClick={() => void toggle()}>{busy ? "Saving…" : suspended ? "Reactivate" : protectedCompany ? "Admin protected" : "Suspend"}</button>{protectedCompany && !suspended && <p className="mt-1 text-xs text-muted">Companies with a platform admin cannot be suspended.</p>}{error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}</div>;
}
