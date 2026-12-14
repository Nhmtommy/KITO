"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function OfficeForm() {
  const router = useRouter(); const [name, setName] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const response = await fetch("/api/team/offices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) setError(result.error ?? "Could not create office."); else { setName(""); router.refresh(); }
    setBusy(false);
  }
  return <form onSubmit={submit} className="mt-4 flex flex-wrap gap-2"><label className="sr-only" htmlFor="new-office">Office name</label><input id="new-office" maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} className="field-control min-w-0 flex-1" placeholder="e.g. Entebbe branch" /><button disabled={busy} className="button-secondary">{busy ? "Adding…" : "Add office"}</button>{error && <p role="alert" className="basis-full text-sm text-danger">{error}</p>}</form>;
}
