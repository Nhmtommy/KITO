"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export type ClientRecord = { id: string; name: string; tin: string | null; email: string | null; phone: string | null; address: string | null };
const fieldClass = "field-control";

export default function ClientsManager({ initial }: { initial: ClientRecord[] }) {
  const [clients, setClients] = useState(initial);
  const [name, setName] = useState("");
  const [tin, setTin] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(null);
    try {
      const response = await fetch("/api/clients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, tin, email, phone, address }) });
      const result = await response.json() as ClientRecord & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not save customer.");
      setClients((current) => [...current, result].sort((a, b) => a.name.localeCompare(b.name)));
      setName(""); setTin(""); setEmail(""); setPhone(""); setAddress("");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not save customer."); }
    finally { setSaving(false); }
  }

  return <div className="grid items-start gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
    <form onSubmit={submit} className="surface-card space-y-4 p-5 sm:p-6">
      <div><h2 className="font-bold">Add customer</h2><p className="mt-1 text-sm text-muted">Name is the only required field.</p></div>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Customer or company name<input value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} required /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">TIN<input value={tin} onChange={(e) => setTin(e.target.value)} className={fieldClass} /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Phone<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={fieldClass} /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Address<input value={address} onChange={(e) => setAddress(e.target.value)} className={fieldClass} /></label>
      {error && <p role="alert" className="rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-red-200">{error}</p>}
      <button type="submit" disabled={saving} className="button-primary w-full">{saving ? "Saving…" : "Save customer"}</button>
    </form>
    <section className="surface-card overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-border-subtle p-5 sm:p-6"><div><h2 className="font-bold">Saved customers</h2><p className="mt-1 text-xs text-muted"><span className="font-mono tabular-nums text-secondary">{clients.length}</span> saved</p></div><Link href="/documents/new" className="text-xs font-bold text-cyan hover:text-sky-300">New proforma →</Link></div>
      {clients.length ? <ul className="divide-y divide-border-subtle">{clients.map((client) => <li key={client.id} className="px-5 py-4 sm:px-6"><p className="text-sm font-bold">{client.name}</p><p className="mt-1 text-xs text-muted">{[client.phone, client.email, client.tin ? `TIN ${client.tin}` : ""].filter(Boolean).join(" · ") || "No contact details added"}</p></li>)}</ul> : <div className="p-10 text-center text-sm text-muted">Your saved customers will appear here.</div>}
    </section>
  </div>;
}
