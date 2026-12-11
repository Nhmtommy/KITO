"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SuspensionControl({ id, suspended }: { id: string; suspended: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function toggle() {
    setBusy(true); setError("");
    const response = await fetch(`/api/platform-admin/businesses/${id}/suspension`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ suspended: !suspended }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) setError(result.error ?? "Could not update company."); else router.refresh();
    setBusy(false);
  }
  return <div className="text-right"><button className="button-secondary !min-h-9 text-xs" type="button" disabled={busy} onClick={() => void toggle()}>{busy ? "Saving…" : suspended ? "Reactivate" : "Suspend"}</button>{error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}</div>;
}
