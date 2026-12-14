"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function ClaimCompanyForm({ initialBusinessId = "" }: { initialBusinessId?: string }) {
  const router = useRouter(); const [businessId, setBusinessId] = useState(initialBusinessId); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/business/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId: businessId.trim() }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not link company.");
      router.replace("/dashboard"); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not link company."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-6 space-y-4"><label className="grid gap-1.5 text-sm font-semibold text-secondary">Company ID<input required value={businessId} onChange={(event) => setBusinessId(event.target.value)} className="field-control font-mono" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" /></label>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<button disabled={busy} className="button-primary w-full">{busy ? "Checking access…" : "Link existing company"}</button></form>;
}
