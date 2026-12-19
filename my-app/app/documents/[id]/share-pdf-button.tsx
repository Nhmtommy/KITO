"use client";

import { useState } from "react";

export default function SharePdfButton({ data, message }: { data: { number: string }; message: string }) {
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState("");

  async function sharePdf() {
    setSharing(true);
    setStatus("Preparing your proforma PDF…");
    let frame: HTMLIFrameElement | null = null;
    try {
      const original = document.querySelector<HTMLElement>("[data-proforma-document]");
      if (!original) throw new Error("The preview is not ready.");
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"), import("jspdf"),
      ]);

      // Give the export its own desktop viewport, including on mobile browsers.
      frame = document.createElement("iframe");
      frame.setAttribute("aria-hidden", "true");
      frame.tabIndex = -1;
      Object.assign(frame.style, {
        position: "fixed", left: "0", top: "0", width: "1024px", minWidth: "1024px",
        maxWidth: "none", height: "1400px", border: "0", zIndex: "-2147483647",
        pointerEvents: "none",
      });
      document.body.appendChild(frame);
      const exportDocument = frame.contentDocument;
      if (!exportDocument) throw new Error("Could not prepare the preview.");
      exportDocument.open();
      exportDocument.write('<!doctype html><html><head><meta name="viewport" content="width=1024"></head><body></body></html>');
      exportDocument.close();
      exportDocument.documentElement.className = document.documentElement.className;
      exportDocument.body.className = document.body.className;
      const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
      await Promise.all(styles.map((style) => new Promise<void>((resolve) => {
        const copy = style.cloneNode(true) as HTMLElement;
        if (copy.tagName === "LINK") {
          copy.addEventListener("load", () => resolve(), { once: true });
          copy.addEventListener("error", () => resolve(), { once: true });
          window.setTimeout(resolve, 5000);
        } else {
          resolve();
        }
        exportDocument.head.appendChild(copy);
      })));
      const reset = exportDocument.createElement("style");
      reset.textContent = "html, body { margin: 0 !important; padding: 0 !important; -webkit-text-size-adjust: none !important; text-size-adjust: none !important; }";
      exportDocument.head.appendChild(reset);
      const article = exportDocument.importNode(original, true) as HTMLElement;
      Object.assign(article.style, {
        width: "794px", minWidth: "794px", maxWidth: "794px",
        boxSizing: "border-box", boxShadow: "none", borderRadius: "0",
      });
      article.style.setProperty("-webkit-text-size-adjust", "none");
      article.style.setProperty("text-size-adjust", "none");
      exportDocument.body.appendChild(article);
      await exportDocument.fonts.ready;
      await Promise.all(Array.from(article.querySelectorAll("img")).map((image) =>
        Promise.race([image.decode().catch(() => undefined), new Promise<void>((resolve) => window.setTimeout(resolve, 5000))]),
      ));

      const layout: {
        header: { top: number; bottom: number } | null;
        bodyBounds: { top: number; bottom: number } | null;
        breaks: number[];
      } = { header: null, bodyBounds: null, breaks: [] };
      const canvas = await html2canvas(article, {
        scale: 2, width: 794, windowWidth: 1024, windowHeight: 1400,
        scrollX: 0, scrollY: 0, backgroundColor: "#ffffff", useCORS: true, logging: false,
        onclone: (cloned, captured) => {
          const colors: Record<string, string> = {
            "--color-white": "#ffffff", "--color-zinc-900": "#18181b",
            "--color-zinc-800": "#27272a", "--color-zinc-700": "#3f3f46",
            "--color-zinc-600": "#52525b", "--color-zinc-500": "#71717a",
            "--color-zinc-400": "#a1a1aa", "--color-zinc-300": "#d4d4d8",
            "--color-zinc-200": "#e4e4e7", "--color-orange-800": "#9a3412",
            "--color-orange-700": "#c2410c", "--color-orange-600": "#ea580c",
          };
          for (const [name, value] of Object.entries(colors)) cloned.documentElement.style.setProperty(name, value);
          // Measure page breaks in the same desktop-sized document that is rendered.
          captured.style.setProperty("-webkit-text-size-adjust", "none");
          captured.style.setProperty("text-size-adjust", "none");
          const rect = captured.getBoundingClientRect();
          const bounds = (element: Element) => {
            const box = element.getBoundingClientRect();
            return { top: box.top - rect.top, bottom: box.bottom - rect.top };
          };
          const table = captured.querySelector("[data-proforma-items]");
          const head = table?.querySelector("thead");
          const body = table?.querySelector("tbody");
          layout.header = head ? bounds(head) : null;
          layout.bodyBounds = body ? bounds(body) : null;
          layout.breaks = [
            ...Array.from(table?.querySelectorAll("tbody tr") ?? []).map((row) => bounds(row).bottom),
            ...Array.from(captured.querySelectorAll("[data-proforma-totals], [data-proforma-summary], [data-proforma-signature]")).map((block) => bounds(block).top),
          ].sort((a, b) => a - b);
        },
      });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      const { header, bodyBounds, breaks } = layout;
      const scale = canvas.width / 794;
      const pageHeight = Math.ceil(canvas.width * 297 / 210);
      let top = 0;
      let page = 0;
      while (top < canvas.height) {
        const sourceTop = top / scale;
        const repeat = page > 0 && header && bodyBounds && sourceTop >= bodyBounds.top && sourceTop < bodyBounds.bottom;
        const headerHeight = repeat && header ? Math.round((header.bottom - header.top) * scale) : 0;
        const limit = Math.min(canvas.height, top + pageHeight - headerHeight);
        const boundary = limit === canvas.height ? limit : breaks
          .map((value) => Math.round(value * scale))
          .filter((value) => value > top + 1 && value <= limit).at(-1) ?? limit;
        const slice = boundary - top;
        const sheet = document.createElement("canvas");
        sheet.width = canvas.width;
        sheet.height = pageHeight;
        const context = sheet.getContext("2d");
        if (!context) throw new Error("Could not render the PDF.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, sheet.width, sheet.height);
        if (repeat && header) {
          context.drawImage(canvas, 0, header.top * scale, canvas.width, headerHeight, 0, 0, canvas.width, headerHeight);
        }
        context.drawImage(canvas, 0, top, canvas.width, slice, 0, headerHeight, canvas.width, slice);
        if (page++) pdf.addPage();
        pdf.addImage(sheet.toDataURL("image/png"), "PNG", 0, 0, 210, 297, undefined, "FAST");
        top = boundary;
      }
      const file = new File([pdf.output("blob")], `${data.number}.pdf`, { type: "application/pdf" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `Proforma ${data.number}`, text: message, files: [file] });
        setStatus("Choose WhatsApp in the share menu to send the PDF.");
      } else {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
        setStatus("PDF downloaded. Attach it to the WhatsApp message.");
      }
    } catch (error) {
      setStatus(error instanceof Error && error.name === "AbortError" ? "" : "Could not prepare the PDF. Try Print / Save as PDF instead.");
    } finally {
      frame?.remove();
      setSharing(false);
    }
  }

  return <>
    <button type="button" onClick={sharePdf} disabled={sharing} aria-label="Share proforma PDF on WhatsApp" title="Share proforma PDF on WhatsApp" className="button-secondary !min-h-11 !w-11 !p-0 disabled:cursor-wait disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 8.2c.2-.4.4-.4.7-.4h.4c.2 0 .3.1.4.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.3.2-.3.5.3.6.8 1.1 1.4 1.5.2.1.4.1.5-.1l.7-.8c.2-.3.3-.4.6-.3l1.5.7c.3.1.4.2.4.4 0 .3-.2 1.1-.6 1.4-.4.4-1 .6-1.6.5-.7-.1-1.6-.5-2.5-1.1-1.4-.8-2.2-1.9-2.6-2.9-.3-.7-.3-1.4-.1-1.9.2-.4.5-.8.8-1Z" fill="currentColor"/></svg>
    </button>
    {status && <span role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border-subtle bg-surface p-4 text-sm text-primary shadow-card">{status}</span>}
  </>;
}
