"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AcceptInvitation({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function accept() {
    setLoading(true); setError(null);
    try {
      const response = await fetch("/api/team/invitations/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not accept invitation.");
      router.replace("/dashboard"); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not accept invitation."); }
    finally { setLoading(false); }
  }
  return <div className="mt-6"><button className="button-primary" type="button" disabled={loading} onClick={accept}>{loading ? "Joining…" : "Accept invitation"}</button>{error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}</div>;
}
