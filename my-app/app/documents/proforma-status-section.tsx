"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { formatMoney, formatProformaStatus } from "@/lib/proforma";

type Proforma = {
  id: string;
  number: string;
  status: string;
  total: number;
  created_at: string;
  registration_number: string | null;
  client: { name: string }[] | { name: string } | null;
};

export default function ProformaStatusSection({
  title,
  documents,
  empty,
}: {
  title: string;
  documents: Proforma[];
  empty: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <section className="surface-card mb-3 overflow-hidden">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current)}
          className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-hover/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:px-6"
        >
          <span>
            <span className="block text-base font-bold">{title}</span>
            <span className="mt-1 block text-xs text-muted">
              {documents.length} {documents.length === 1 ? "proforma" : "proformas"}
            </span>
          </span>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
            <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      <div id={panelId} hidden={!open}>
        {documents.length ? (
          <>
            <div className="hidden overflow-x-auto border-t border-border-subtle md:block">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-surface/70 text-[10px] font-bold uppercase tracking-[0.15em] text-muted">
                <tr>
                  <th className="px-6 py-3.5">Document</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Registration</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-6 py-3.5 text-right">Grand total</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => {
                  const client = Array.isArray(doc.client) ? doc.client[0] : doc.client;
                  return (
                    <tr key={doc.id} className="border-t border-border-subtle transition hover:bg-hover/25">
                      <td className="px-6 py-4"><Link href={`/documents/${doc.id}`} className="font-mono text-xs font-semibold tabular-nums text-cyan hover:text-sky-300">{doc.number}</Link></td>
                      <td className="px-4 py-4 font-semibold text-primary">{client?.name ?? "—"}</td>
                      <td className="px-4 py-4 text-xs text-secondary">{doc.registration_number ?? "—"}</td>
                      <td className="px-4 py-4 text-xs text-secondary">{new Date(doc.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</td>
                      <td className="px-6 py-4 text-right font-mono text-xs font-semibold tabular-nums">{formatMoney(Number(doc.total))}</td>
                      <td className="px-6 py-4"><span className="inline-flex rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-secondary">{formatProformaStatus(doc.status)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            <ul className="divide-y divide-border-subtle border-t border-border-subtle md:hidden">
              {documents.map((doc) => {
                const client = Array.isArray(doc.client) ? doc.client[0] : doc.client;
                return (
                  <li key={doc.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/documents/${doc.id}`} className="min-w-0 break-all font-mono text-xs font-semibold tabular-nums text-cyan">{doc.number}</Link>
                      <span className="shrink-0 rounded-full border border-border-subtle bg-surface px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-secondary">{formatProformaStatus(doc.status)}</span>
                    </div>
                    <p className="mt-2 break-words text-sm font-semibold text-primary">{client?.name ?? "—"}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{new Date(doc.created_at).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}</span>
                      <span className="font-mono font-semibold tabular-nums text-primary">{formatMoney(Number(doc.total))}</span>
                    </div>
                    {doc.registration_number && <p className="mt-1 text-xs text-muted">Registration: {doc.registration_number}</p>}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="border-t border-border-subtle px-5 py-6 text-sm text-muted sm:px-6">{empty}</p>
        )}
      </div>
    </section>
  );
}
