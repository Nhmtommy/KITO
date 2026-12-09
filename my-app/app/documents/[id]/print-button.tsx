"use client";

export default function PrintButton() {
  return <button type="button" onClick={() => window.print()} aria-label="Print or save as PDF" title="Print or save as PDF" className="button-primary print:hidden !min-h-11 !w-11 !p-0"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M17 11h.01" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg></button>;
}
