"use client";

import { useEffect, useState } from "react";
import type { ProformaPdfData } from "@/lib/proforma-pdf";
import { prepareProformaPdf } from "./pdf-action";

export default function SharePdfButton({ data, message }: { data: ProformaPdfData; message: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    async function prepare() {
      try {
        const logo = await previewLogo();
        const encoded = await prepareProformaPdf({ ...data, business: { ...data.business, logo } });
        const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
        if (active) setFile(new File([bytes], `${data.number}.pdf`, { type: "application/pdf" }));
      } catch {
        if (active) setStatus("Could not prepare the PDF. Reload the page and try again.");
      }
    }
    void prepare();
    return () => { active = false; };
  }, [data]);

  async function sharePdf() {
    if (!file) return;
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `Proforma ${data.number}`, text: message, files: [file] });
        setStatus("Choose WhatsApp to send the PDF.");
      } else {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setStatus("PDF downloaded. Attach it in WhatsApp.");
      }
    } catch (error) {
      setStatus(error instanceof Error && error.name === "AbortError" ? "" : "Sharing failed. Please try again.");
    }
  }

  return <>
    <button type="button" onClick={sharePdf} disabled={!file} aria-label="Share proforma PDF on WhatsApp" title="Share proforma PDF on WhatsApp" className="button-secondary !min-h-11 !w-11 !p-0 disabled:cursor-wait disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 8.2c.2-.4.4-.4.7-.4h.4c.2 0 .3.1.4.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.3.2-.1.5.3.6.8 1.1 1.4 1.5.2.1.4.1.5-.1l.7-.8c.2-.2.3-.3.6-.1l1.5.7c.3.1.4.2.4.4 0 .3-.2 1.1-.6 1.4-.4.4-1 .6-1.6.5-.7-.1-1.6-.5-2.5-1.1-1.4-.8-2.3-2.2-2.6-2.9-.3-.7-.3-1.4 0-1.9.2-.4.5-.8.8-1Z" fill="currentColor"/></svg>
    </button>
    {status && <span role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border-subtle bg-surface p-4 text-sm text-primary shadow-card">{status}</span>}
  </>;
}

async function previewLogo(): Promise<string | null> {
  const image = document.querySelector<HTMLImageElement>("[data-proforma-document] img");
  if (!image) return null;
  try {
    await Promise.race([image.decode(), new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Logo timed out")), 5000))]);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 300;
    const scale = 300 / Math.max(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    canvas.getContext("2d")?.drawImage(image, (300 - width) / 2, (300 - height) / 2, width, height);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}
