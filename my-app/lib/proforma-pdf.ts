import { amountInWordsUGX, formatMoney } from "./proforma";

export type ProformaPdfData = {
  number: string; date: string; customer: string; vehicle: string | null;
  registration: string | null; mileage: string | null; subtotal: number;
  vat: number; vatEnabled: boolean; total: number;
  lines: Array<{ description: string; hs: string | null; quantity: number; rate: number; total: number }>;
  business: { name: string; address: string; phone: string; email: string | null; tin: string | null; logo: string | null; mtn: string | null; airtel: string | null };
};

export async function createProformaPdf(data: ProformaPdfData) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const left = 13, right = 197, bottom = 289;
  const ink = [24, 24, 27] as const, muted = [82, 82, 91] as const;
  const orange = [194, 65, 12] as const, border = [212, 212, 216] as const;
  let y = 18;
  const font = (size: number, bold = false, color: readonly [number, number, number] = ink) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
  };
  const text = (value: string, x: number, baseline: number, size = 10, bold = false,
    color: readonly [number, number, number] = ink, align: "left" | "right" | "center" = "left") => {
    font(size, bold, color);
    pdf.text(value.replace(/\u00a0/g, " "), x, baseline, { align });
  };
  const wrap = (value: string, width: number, size = 10, bold = false): string[] => {
    font(size, bold);
    return pdf.splitTextToSize(value.replace(/\u00a0/g, " ") || " ", width) as string[];
  };
  const rule = (at: number, color: readonly [number, number, number] = border) => {
    pdf.setDrawColor(...color);
    pdf.setLineWidth(0.25);
    pdf.line(left, at, right, at);
  };
  const nextPage = () => {
    pdf.addPage();
    y = 17;
    text(`Proforma ${data.number}`, left, y, 10, true, orange);
    y += 5;
    rule(y);
    y += 5;
  };
  const columns = [left, 24, 105, 127, 161, right];
  const tableHeader = () => {
    pdf.setFillColor(244, 244, 245);
    pdf.rect(left, y, right - left, 9, "F");
    text("No.", 18.5, y + 6, 9, true, ink, "center");
    text("Item / service", 27, y + 6, 9, true);
    text("Quantity", 124, y + 6, 8, true, ink, "right");
    text("Rate", 158, y + 6, 9, true, ink, "right");
    text("Amount", right - 3, y + 6, 9, true, ink, "right");
    y += 9;
    rule(y);
  };
  const logo = data.business.logo?.startsWith("data:image/png;base64,") ? data.business.logo : null;
  const nameX = logo ? left + 24 : left;
  if (logo) {
    try {
      const size = pdf.getImageProperties(logo);
      const scale = 20 / Math.max(size.width, size.height);
      const w = size.width * scale, h = size.height * scale;
      pdf.addImage(logo, "PNG", left + (20 - w) / 2, y - 4 + (20 - h) / 2, w, h);
    } catch { /* The document remains usable if the logo cannot be decoded. */ }
  }
  const headerRight = right - 34;
  const centerX = (nameX + headerRight) / 2;
  text(data.number, right, y, 11, true, [185, 28, 28], "right");
  for (const line of wrap(data.business.name, headerRight - nameX, 19, true)) {
    text(line, centerX, y, 19, true, ink, "center");
    y += 7;
  }
  for (const value of [data.business.address, `Tel: ${[data.business.phone, data.business.email].filter(Boolean).join(" · ")}`].filter(Boolean)) {
    for (const line of wrap(value, headerRight - nameX, 10)) {
      text(line, centerX, y, 10, false, muted, "center");
      y += 4.6;
    }
  }
  if (logo) y = Math.max(y, 35);
  y += 3;
  rule(y, orange);
  y += 7;
  if (data.business.tin) text(`TIN: ${data.business.tin}`, left, y, 8, true, muted);
  text("PROFORMA INVOICE", 105, y, 11, true, orange, "center");
  text(`Date · ${data.date}`, right, y, 8, false, muted, "right");
  y += 5;
  rule(y);
  y += 7;
  const start = y;
  text("PI TO:", left, y, 8, true, orange);
  y += 5;
  for (const line of wrap(data.customer, 82, 11, true)) { text(line, left, y, 11, true); y += 5; }
  let vehicleY = start;
  text("Vehicle details", 110, vehicleY, 12, true);
  vehicleY += 4.5;
  for (const [label, value] of [["Vehicle", data.vehicle], ["Registration", data.registration], ["Mileage", data.mileage]]) {
    if (!value) continue;
    const lines = wrap(value, 43, 11);
    text(label!, 110, vehicleY, 11, true, muted);
    for (const line of lines) { text(line, 150, vehicleY, 11); vehicleY += 4.3; }
  }
  // A4 is 297 mm tall. Keep the first 30% for the document details.
  y = Math.max(89, Math.max(y, vehicleY) + 11);
  const words = wrap(amountInWordsUGX(data.total), right - left, 10, true);
  const payments = [data.business.mtn && `MTN MoMo: ${data.business.mtn}`, data.business.airtel && `Airtel Money: ${data.business.airtel}`].filter((v): v is string => Boolean(v));
  const paymentLines = payments.flatMap((payment) => wrap(payment, right - left, 10));
  const signature = wrap(`For ${data.business.name}`, 52, 9, true);
  const footerHeight = 15 + 5 + words.length * 4.5 + (paymentLines.length ? 5 + paymentLines.length * 4.5 : 0) + 13 + signature.length * 4.5;
  // Reserve the bottom 20% for totals, words, payment details and signature.
  const footerTop = Math.min(237, bottom - footerHeight);
  const closeTable = () => {
    if (y < footerTop) {
      pdf.setDrawColor(...border);
      for (const x of columns) pdf.line(x, y, x, footerTop);
      y = footerTop;
      rule(y);
    }
  };
  if (y + 20 > footerTop) nextPage();
  tableHeader();
  data.lines.forEach((line, index) => {
    const description = wrap(line.description + (line.hs ? `\nHS ${line.hs}` : ""), 76, 10);
    const rate = wrap(formatMoney(line.rate), 31, 9);
    const amount = wrap(formatMoney(line.total), 32, 9, true);
    const count = Math.max(description.length, rate.length, amount.length);
    const height = Math.max(9, count * 4.5 + 4);
    if (y + height > footerTop && height < footerTop - 36) { closeTable(); nextPage(); tableHeader(); }
    // Extremely long descriptions continue on the next page.
    let offset = 0;
    while (offset < count) {
      if (footerTop - y < 9) { closeTable(); nextPage(); tableHeader(); }
      const take = Math.min(count - offset, Math.max(1, Math.floor((footerTop - y - 4) / 4.5)));
      const h = take * 4.5 + 4;
      if (offset === 0) text(String(index + 1).padStart(2, "0"), 18.5, y + 5, 9, false, muted, "center");
      for (let i = 0; i < take; i++) {
        const baseline = y + 5 + i * 4.5;
        if (description[offset + i]) text(description[offset + i], 27, baseline, 10);
        if (offset + i === 0) text(String(line.quantity), 124, baseline, 9, false, ink, "right");
        if (rate[offset + i]) text(rate[offset + i], 158, baseline, 9, false, ink, "right");
        if (amount[offset + i]) text(amount[offset + i], right - 3, baseline, 9, true, ink, "right");
      }
      pdf.setDrawColor(...border);
      for (const x of columns) pdf.line(x, y, x, y + h);
      y += h;
      rule(y);
      offset += take;
      if (offset < count) { closeTable(); nextPage(); tableHeader(); }
    }
  });
  closeTable();
  for (const [label, value] of [
    ["Subtotal", formatMoney(data.subtotal)],
    [data.vatEnabled ? "VAT (18%)" : "VAT (exempt/export)", data.vatEnabled ? formatMoney(data.vat) : "Not applicable"],
    ["Grand total", formatMoney(data.total)],
  ]) {
    y += 5;
    const size = label === "Grand total" ? 12 : 10;
    text(label, left + 3, y, size, true, muted);
    text(value, right - 3, y, size, true, label === "Grand total" ? orange : ink, "right");
    rule(y + 1);
  }
  y += 5;
  text("AMOUNT IN WORDS", left, y, 8, true, muted);
  for (const line of words) {
    y += 4.5; text(line, left, y, 10, true);
  }
  if (paymentLines.length) {
    y += 5;
    for (const line of paymentLines) {
      y += 4.5; text(line, left, y, 10, false, muted);
    }
  }
  y += 10;
  pdf.setDrawColor(...muted);
  pdf.line(145, y, right, y);
  y += 4;
  text("Authorized signature", 171, y, 8, true, muted, "center");
  for (const line of signature) {
    y += 4.5; text(line, 171, y, 9, true, ink, "center");
  }
  return pdf;
}
