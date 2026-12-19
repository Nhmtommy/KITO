"use client";

import { useState } from "react";
import type { ProformaPdfData } from "@/lib/proforma-pdf";
import { proformaBlob } from "./proforma-blob";

export default function PrintButton({ data }: { data: ProformaPdfData }) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function printPdf() {
    const viewer = window.open("", "_blank");
    if (!viewer) { setStatus("Allow pop-ups to open the PDF for printing."); return; }
    viewer.opener = null;
    viewer.document.title = "Preparing proforma";
    viewer.document.body.textContent = "Preparing PDF…";
    setLoading(true);
    setStatus("");
    try {
      const url = URL.createObjectURL(await proformaBlob(data));
      viewer.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 3_600_000);
    } catch {
      viewer.close();
      setStatus("Could not prepare the PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <>
    <button type="button" onClick={printPdf} disabled={loading} aria-label="Open PDF for printing" title="Open PDF for printing" className="button-primary print:hidden !min-h-11 !w-11 !p-0"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 15h10v6H7z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M17 11h.01" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg></button>
    {status && <span role="status" className="text-sm print:hidden">{status}</span>}
  </>;
}
