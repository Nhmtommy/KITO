import type { jsPDF } from "jspdf";
import { amountInWordsUGX, formatMoney } from "./proforma";

export type PdfProforma = {
  number: string; date: string; client: string; vehicle: string | null;
  registration: string | null; mileage: string | null; subtotal: number;
  vat: number; vatEnabled: boolean; total: number;
  lines: Array<{ description: string; hs: string | null; quantity: number; rate: number; total: number }>;
  business: { name: string; address: string; phone: string; email: string | null; tin: string | null; logo: string | null; mtn: string | null; airtel: string | null };
};

export async function createProformaPdf(data: PdfProforma) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const left = 15, right = 195, bottom = 280;
  let y = 17;
  const text = (value: string, x: number, top: number, size = 10, bold = false, align: "left" | "right" = "left") => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(35, 40, 48);
    pdf.text(value, x, top, { align });
  };
  const wrap = (value: string, width: number, size = 10): string[] => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(size);
    return pdf.splitTextToSize(value || " ", width) as string[];
  };
  const rule = (top: number) => {
    pdf.setDrawColor(210, 215, 220);
    pdf.line(left, top, right, top);
  };
  const newPage = () => {
    pdf.addPage();
    y = 18;
    text(`Proforma ${data.number}`, left, y, 10, true);
    y += 8;
    rule(y);
    y += 5;
  };
  const ensure = (height: number) => { if (y + height > bottom) newPage(); };
  const header = () => {
    pdf.setFillColor(245, 245, 245);
    pdf.rect(left, y, right - left, 9, "F");
    text("No.", left + 2, y + 6, 9, true);
    text("Item / service", 29, y + 6, 9, true);
    text("Qty", 133, y + 6, 9, true, "right");
    text("Rate", 164, y + 6, 9, true, "right");
    text("Amount", right - 2, y + 6, 9, true, "right");
    y += 9;
  };

  // Use PDF text and shapes so screen zoom and browser CSS cannot distort the export.
  const logo = data.business.logo ? await loadLogo(data.business.logo) : null;
  if (logo) pdf.addImage(logo, "PNG", left, y - 5, 16, 16, undefined, "FAST");
  const nameX = logo ? left + 20 : left;
  for (const line of wrap(data.business.name, right - nameX, 19)) {
    text(line, nameX, y, 19, true);
    y += 8;
  }
  if (logo) y = Math.max(y, 31);
  for (const value of [data.business.address, [data.business.phone, data.business.email].filter(Boolean).join(" | "), data.business.tin ? `TIN: ${data.business.tin}` : ""].filter(Boolean)) {
    for (const line of wrap(value, 175, 9)) { text(line, left, y, 9); y += 4.5; }
  }
  pdf.setDrawColor(234, 88, 12);
  pdf.setLineWidth(0.7);
  pdf.line(left, y + 2, right, y + 2);
  y += 10;
  text("PROFORMA INVOICE", left, y, 14, true);
  text(data.number, right, y, 10, true, "right");
  y += 7;
  text(`Date: ${data.date}`, left, y, 9);
  y += 7;
  for (const value of [`Customer: ${data.client}`, data.vehicle && `Vehicle: ${data.vehicle}`, data.registration && `Registration: ${data.registration}`, data.mileage && `Mileage: ${data.mileage}`].filter((v): v is string => Boolean(v))) {
    for (const line of wrap(value, 175)) { ensure(5); text(line, left, y); y += 5; }
  }
  y += 4;
  ensure(18);
  header();
  data.lines.forEach((line, index) => {
    const description = wrap(line.description + (line.hs ? `\nHS ${line.hs}` : ""), 91, 9);
    const rowHeight = description.length * 4.5 + 4;
    if (rowHeight <= bottom - 35 && y + rowHeight > bottom) { newPage(); header(); }
    // Very long descriptions continue on the next page without clipping.
    let offset = 0;
    while (offset < description.length) {
      if (y + 9 > bottom) { newPage(); header(); }
      const count = Math.max(1, Math.min(description.length - offset, Math.floor((bottom - y - 3) / 4.5)));
      const height = count * 4.5 + 4;
      if (y + height > bottom) { newPage(); header(); continue; }
      if (!offset) {
        text(String(index + 1), left + 2, y + 5, 9);
        text(String(line.quantity), 133, y + 5, 9, false, "right");
        text(formatMoney(line.rate), 164, y + 5, 8, false, "right");
        text(formatMoney(line.total), right - 2, y + 5, 8, true, "right");
      }
      description.slice(offset, offset + count).forEach((part, i) => text(part, 29, y + 5 + i * 4.5, 9));
      y += height;
      rule(y);
      offset += count;
      if (offset < description.length) { newPage(); header(); }
    }
  });
  if (y + 30 > bottom) newPage();
  for (const [label, value] of [["Subtotal", formatMoney(data.subtotal)], [data.vatEnabled ? "VAT (18%)" : "VAT (exempt/export)", data.vatEnabled ? formatMoney(data.vat) : "Not applicable"], ["Grand total", formatMoney(data.total)]]) {
    y += 7;
    text(label, 115, y, 10, label === "Grand total");
    text(value, right - 2, y, 10, true, "right");
  }
  y += 9;
  for (const value of ["Amount in words", amountInWordsUGX(data.total), data.business.mtn && `MTN MoMo: ${data.business.mtn}`, data.business.airtel && `Airtel Money: ${data.business.airtel}`].filter((v): v is string => Boolean(v))) {
    for (const line of wrap(value, 175, 9)) { ensure(5); text(line, left, y, 9); y += 5; }
  }
  ensure(23);
  y += 14;
  pdf.setDrawColor(120, 125, 130);
  pdf.line(140, y, right, y);
  text("Authorized signature", right, y + 5, 9, false, "right");
  return pdf;
}

async function loadLogo(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = window.setTimeout(() => resolve(null), 5000);
    image.crossOrigin = "anonymous";
    image.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 300 / Math.max(image.naturalWidth, image.naturalHeight));
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        canvas.width = canvas.height = 300;
        canvas.getContext("2d")?.drawImage(image, (300 - width) / 2, (300 - height) / 2, width, height);
        resolve(canvas.toDataURL("image/png"));
      } catch { resolve(null); }
    };
    image.onerror = () => { window.clearTimeout(timer); resolve(null); };
    image.src = url;
  });
}
