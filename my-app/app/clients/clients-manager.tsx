"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { authenticatedFetch } from "@/lib/supabase/authenticated-fetch";

export type ClientRecord = { id: string; name: string; tin: string | null; email: string | null; phone: string | null; address: string | null };
const fieldClass = "field-control";

export default function ClientsManager({ initial, canManage = true, canAdd = true, openNewOnLoad = false }: { initial: ClientRecord[]; canManage?: boolean; canAdd?: boolean; openNewOnLoad?: boolean }) {
  const [clients, setClients] = useState(initial);
  const [name, setName] = useState("");
  const [tin, setTin] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(openNewOnLoad && canAdd);
  const [clientToDelete, setClientToDelete] = useState<ClientRecord | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function removeClient() {
    if (!clientToDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await authenticatedFetch(`/api/clients/${clientToDelete.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not remove this customer.");
      setClients((current) => current.filter((client) => client.id !== clientToDelete.id));
      setClientToDelete(null);
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : "Could not remove this customer.");
    } finally {
      setDeleting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(null);
    try {
      const response = await authenticatedFetch("/api/clients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, tin, email, phone, address }) });
      const result = await response.json() as ClientRecord & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not save customer.");
      setClients((current) => [...current, result].sort((a, b) => a.name.localeCompare(b.name)));
      setName(""); setTin(""); setEmail(""); setPhone(""); setAddress("");
      setFormOpen(false);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not save customer."); }
    finally { setSaving(false); }
  }

  return <>
    {!canManage && <p className="surface-card p-4 text-sm text-secondary">You can add customers. Only company owners and managers can remove them.</p>}
    {canAdd && formOpen && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }} className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="add-customer-title" className="surface-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6">
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-start justify-between gap-4"><div><h2 id="add-customer-title" className="font-bold">Add customer</h2><p className="mt-1 text-sm text-muted">Name is the only required field.</p></div><button type="button" aria-label="Close form" onClick={() => setFormOpen(false)} className="button-secondary !min-h-9 !px-3">✕</button></div>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Customer or company name<input value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} required /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">TIN<input value={tin} onChange={(e) => setTin(e.target.value)} className={fieldClass} /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Phone<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={fieldClass} /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Address<input value={address} onChange={(e) => setAddress(e.target.value)} className={fieldClass} /></label>
      {error && <p role="alert" className="rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-red-200">{error}</p>}
      <button type="submit" disabled={saving} className="button-primary w-full">{saving ? "Saving…" : "Save customer"}</button>
    </form>
      </section>
    </div>}
    <div className="grid items-start gap-6">
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle p-5 sm:p-6"><div><h2 className="font-bold">Saved customers</h2><p className="mt-1 text-xs text-muted"><span className="font-mono tabular-nums text-secondary">{clients.length}</span> saved</p></div><div className="flex items-center gap-2"><Link href="/documents/new" className="button-secondary">New proforma</Link>{canAdd && <button type="button" onClick={() => setFormOpen(true)} className="button-primary">New customer</button>}</div></div>
      {clients.length ? <ul className="divide-y divide-border-subtle">{clients.map((client) => <li key={client.id} className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6"><div className="min-w-0"><p className="truncate text-sm font-bold">{client.name}</p><p className="mt-1 truncate text-xs text-muted">{[client.phone, client.email, client.tin ? `TIN ${client.tin}` : ""].filter(Boolean).join(" · ") || "No contact details added"}</p></div>{canManage && <button type="button" onClick={() => { setClientToDelete(client); setDeleteError(""); }} aria-label={`Remove ${client.name}`} className="button-secondary min-h-10 shrink-0 px-3 text-xs text-danger">Remove</button>}</li>)}</ul> : <div className="p-10 text-center text-sm text-muted">Your saved customers will appear here.</div>}
    </section>
    </div>
    {canManage && clientToDelete && <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setClientToDelete(null); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="remove-customer-title" aria-describedby="remove-customer-description" className="surface-card w-full max-w-md p-6 shadow-card">
        <h2 id="remove-customer-title" className="text-lg font-bold">Remove customer?</h2>
        <p className="mt-2 break-words font-semibold text-accent">{clientToDelete.name}</p>
        <p id="remove-customer-description" className="mt-3 text-sm leading-6 text-secondary">This removes the customer from your saved customer list. Customers linked to saved proformas cannot be removed; those documents must be reassigned or deleted first.</p>
        {deleteError && <p role="alert" className="mt-4 rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{deleteError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setClientToDelete(null)} disabled={deleting} className="button-secondary">Cancel</button>
          <button type="button" onClick={removeClient} disabled={deleting} className="button-primary !bg-danger !text-white disabled:opacity-60">{deleting ? "Removing…" : "Remove customer"}</button>
        </div>
      </section>
    </div>}
  </>;
}
