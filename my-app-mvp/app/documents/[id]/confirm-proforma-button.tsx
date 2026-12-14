"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ConfirmProformaButton({ id, number }: { id: string; number: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/documents/${id}/confirm`, { method: "POST" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not confirm this proforma.");
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not confirm this proforma.");
    } finally {
      setSaving(false);
    }
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="button-primary !min-h-11">Mark confirmed</button>
    {open && <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setOpen(false); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-proforma-title" className="surface-card w-full max-w-md p-6 shadow-card">
        <h2 id="confirm-proforma-title" className="text-lg font-bold">Confirm this proforma?</h2>
        <p className="mt-2 font-mono text-sm text-accent">{number}</p>
        <p className="mt-3 text-sm leading-6 text-secondary">This marks the customer’s acceptance in Kito and records the confirmation date. It does not change the proforma amounts.</p>
        {error && <p role="alert" className="mt-4 rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setOpen(false)} disabled={saving} className="button-secondary">Cancel</button>
          <button type="button" onClick={confirm} disabled={saving} className="button-primary disabled:opacity-60">{saving ? "Confirming…" : "Confirm proforma"}</button>
        </div>
      </section>
    </div>}
  </>;
}
