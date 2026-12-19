"use client";

import { useState } from "react";
import type { ProformaPdfData } from "@/lib/proforma-pdf";
import { proformaBlob } from "./proforma-blob";

export default function DownloadPdfButton({ data }: { data: ProformaPdfData }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  async function downloadPdf() {
    setLoading(true);
    setStatus("");
    try {
      const url = URL.createObjectURL(await proformaBlob(data));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${data.number}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setStatus("Could not download the PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <>
    <button type="button" onClick={downloadPdf} disabled={loading} className="button-secondary !min-h-11 print:hidden disabled:cursor-wait disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
      {loading ? "Preparing PDF…" : "Download PDF"}
    </button>
    {status && <span role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border-subtle bg-surface p-4 text-sm text-primary shadow-card">{status}</span>}
  </>;
}
