"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteProformaButton({ id, number }: { id: string; number: string }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not delete this proforma.");
      setConfirmOpen(false);
      router.replace("/documents");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete this proforma.");
      setDeleting(false);
    }
  }

  return <>
    <button type="button" onClick={() => setConfirmOpen(true)} disabled={deleting} aria-label={`Delete proforma ${number}`} title="Delete proforma" className="button-secondary !min-h-11 !w-11 !p-0 text-danger disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    {confirmOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setConfirmOpen(false); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="delete-proforma-title" aria-describedby="delete-proforma-description" className="surface-card w-full max-w-md p-6 shadow-card">
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger">!</span>
          <div className="min-w-0">
            <h2 id="delete-proforma-title" className="text-lg font-bold">Delete proforma?</h2>
            <p className="mt-1 break-words font-mono text-sm text-accent">{number}</p>
          </div>
        </div>
        <p id="delete-proforma-description" className="mt-4 text-sm leading-6 text-secondary">This permanently removes the proforma, its line items, and its activity history. This cannot be undone. Any PDF already sent to a customer will remain with them.</p>
        {error && <p role="alert" className="mt-4 rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => { setConfirmOpen(false); setError(""); }} disabled={deleting} className="button-secondary">Cancel</button>
          <button type="button" onClick={remove} disabled={deleting} className="button-primary !bg-danger !text-white disabled:opacity-60">{deleting ? "Deleting…" : "Delete proforma"}</button>
        </div>
      </section>
    </div>}
    {error && <span role="alert" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-danger/30 bg-surface p-4 text-sm text-primary shadow-card">{error}</span>}
  </>;
}
