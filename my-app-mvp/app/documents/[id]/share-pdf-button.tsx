"use client";

import { useState } from "react";

export default function SharePdfButton({ number, message }: { number: string; message: string }) {
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState("");

  async function sharePdf() {
    setSharing(true);
    setStatus("Preparing your proforma PDF…");
    try {
      const element = document.querySelector<HTMLElement>("[data-proforma-document]");
      if (!element) throw new Error("The proforma preview is not ready.");
      const table = element.querySelector<HTMLElement>("[data-proforma-items]");
      const itemCount = table?.querySelectorAll("tbody tr").length ?? 0;
      const tableRect = table?.getBoundingClientRect();
      const elementRect = element.getBoundingClientRect();
      const scale = tableRect && elementRect.width ? 2 : 0;
      const rowBottoms = table && scale
        ? Array.from(table.querySelectorAll("tr")).map((row) =>
            (row.getBoundingClientRect().bottom - elementRect.top) * scale,
          )
        : [];
      const headerRect = table?.querySelector("thead")?.getBoundingClientRect();
      const headerTop = headerRect && tableRect ? (headerRect.top - elementRect.top) * scale : 0;
      const headerHeight = headerRect ? headerRect.height * scale : 0;

      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        onclone: (clonedDocument) => {
          const root = clonedDocument.documentElement;
          const printColors: Record<string, string> = {
            "--color-white": "rgb(255, 255, 255)",
            "--color-zinc-900": "rgb(24, 24, 27)",
            "--color-zinc-800": "rgb(39, 39, 42)",
            "--color-zinc-700": "rgb(63, 63, 70)",
            "--color-zinc-600": "rgb(82, 82, 91)",
            "--color-zinc-500": "rgb(113, 113, 122)",
            "--color-zinc-400": "rgb(161, 161, 170)",
            "--color-zinc-300": "rgb(212, 212, 216)",
            "--color-zinc-200": "rgb(228, 228, 231)",
            "--color-zinc-100": "rgb(244, 244, 245)",
            "--color-orange-800": "rgb(154, 52, 18)",
            "--color-orange-700": "rgb(194, 65, 12)",
            "--color-orange-600": "rgb(234, 88, 12)",
            "--color-orange-200": "rgb(254, 215, 170)",
            "--color-orange-50": "rgb(255, 247, 237)",
          };
          for (const [name, value] of Object.entries(printColors)) root.style.setProperty(name, value);
          const watermark = clonedDocument.querySelector<HTMLElement>("[data-proforma-watermark]");
          if (watermark) watermark.style.color = "rgba(228, 228, 231, 0.7)";
          const preview = clonedDocument.querySelector<HTMLElement>("[data-proforma-document]");
          if (preview) {
            preview.style.boxShadow = "none";
            preview.style.borderRadius = "0";
          }
        },
      });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      // Round up so a CSS A4 height rounded to whole pixels cannot spill a
      // one-pixel blank sliver onto an extra page.
      const pageHeight = Math.ceil((canvas.width * 297) / 210);
      const singlePageScale = pageHeight / canvas.height;
      if (itemCount <= 5 && canvas.height > pageHeight && singlePageScale >= 0.9) {
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = pageHeight;
        const context = pageCanvas.getContext("2d");
        if (!context) throw new Error("Could not render the proforma PDF.");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        const renderedWidth = canvas.width * singlePageScale;
        context.drawImage(
          canvas,
          0,
          0,
          canvas.width,
          canvas.height,
          (canvas.width - renderedWidth) / 2,
          0,
          renderedWidth,
          pageHeight,
        );
        pdf.addImage(pageCanvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 210, 297, undefined, "FAST");
      } else {
        let top = 0;
        let pageIndex = 0;
        while (top < canvas.height) {
          const repeatedHeaderHeight = pageIndex > 0 ? Math.ceil(headerHeight) : 0;
          const availableContentHeight = pageHeight - repeatedHeaderHeight;
          const limit = Math.min(canvas.height, top + availableContentHeight);
          const rowBoundary = rowBottoms.filter((bottom) => bottom > top + 1 && bottom <= limit).at(-1);
          const end = rowBoundary ?? limit;
          const sliceHeight = Math.max(1, end - top);
          const pageCanvas = document.createElement("canvas");
          pageCanvas.width = canvas.width;
          pageCanvas.height = pageHeight;
          const context = pageCanvas.getContext("2d");
          if (!context) throw new Error("Could not render the proforma PDF.");
          context.fillStyle = "#fff";
          context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          if (pageIndex > 0 && headerHeight > 0) {
            context.drawImage(canvas, 0, headerTop, canvas.width, headerHeight, 0, 0, canvas.width, repeatedHeaderHeight);
          }
          context.drawImage(canvas, 0, top, canvas.width, sliceHeight, 0, repeatedHeaderHeight, canvas.width, sliceHeight);
          if (pageIndex > 0) pdf.addPage();
          pdf.addImage(pageCanvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 210, 297, undefined, "FAST");
          top = end;
          pageIndex += 1;
        }
      }
      const blob = pdf.output("blob");
      const file = new File([blob], `${number}.pdf`, { type: "application/pdf" });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `Proforma ${number}`, text: message, files: [file] });
        setStatus("Choose WhatsApp in the share menu to send the PDF.");
      } else {
        const downloadUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = downloadUrl;
        anchor.download = file.name;
        anchor.click();
        URL.revokeObjectURL(downloadUrl);
        window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
        setStatus("PDF downloaded. Attach it to the WhatsApp message to send the document.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setStatus("");
      } else {
        setStatus(error instanceof Error ? error.message : "Could not prepare the PDF. Try Print / Save as PDF instead.");
      }
    } finally {
      setSharing(false);
    }
  }

  return <>
    <button type="button" onClick={sharePdf} disabled={sharing} aria-label="Share proforma PDF on WhatsApp" title="Share proforma PDF on WhatsApp" className="button-secondary !min-h-11 !w-11 !p-0 disabled:cursor-wait disabled:opacity-60"><WhatsAppIcon /></button>
    {status && <span role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border-subtle bg-surface p-4 text-sm text-primary shadow-card">{status}</span>}
  </>;
}

function WhatsAppIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 8.2c.2-.4.4-.4.7-.4h.4c.2 0 .3.1.4.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.3.6.8 1.1 1.4 1.5.2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.6-.1l1.5.7c.2.1.3.2.3.4 0 .3-.2 1.1-.6 1.4-.4.4-1 .6-1.6.5-.7-.1-1.6-.5-2.5-1.1-1.4-1-2.3-2.2-2.6-2.9-.3-.7-.3-1.4-.1-1.9.2-.4.5-.8.8-1Z" fill="currentColor"/></svg>;
}
