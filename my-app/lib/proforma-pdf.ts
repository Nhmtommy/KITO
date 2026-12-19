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
  const left = 13, right = 197, bottom = 284;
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
  const ensure = (height: number) => { if (y + height > bottom) nextPage(); };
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
  const logo = data.business.logo ? await readLogo(data.business.logo) : null;
  const nameX = logo ? left + 24 : left;
  if (logo) pdf.addImage(logo, "PNG", left, y - 4, 20, 20);
  for (const line of wrap(data.business.name, right - nameX, 18, true)) {
    text(line, nameX, y, 18, true);
    y += 7;
  }
  for (const value of [data.business.address, [data.business.phone, data.business.email].filter(Boolean).join(" · ")].filter(Boolean)) {
    for (const line of wrap(value, right - nameX, 10)) {
      text(line, nameX, y, 10, false, muted);
      y += 4.6;
    }
  }
  if (logo) y = Math.max(y, 35);
  y += 3;
  rule(y, orange);
  y += 7;
  if (data.business.tin) text(`TIN: ${data.business.tin}`, left, y, 8, true, muted);
  text("PROFORMA INVOICE", 105, y, 9, true, orange, "center");
  text(`Date · ${data.date}`, right, y, 8, false, muted, "right");
  y += 5;
  rule(y);
  y += 7;
  const start = y;
  text("PI TO:", left, y, 8, true, orange);
  y += 5;
  for (const line of wrap(data.customer, 82, 11, true)) { text(line, left, y, 11, true); y += 5; }
  let vehicleY = start;
  text("Vehicle details", 110, vehicleY, 10, true);
  vehicleY += 5;
  for (const [label, value] of [["Vehicle", data.vehicle], ["Registration", data.registration], ["Mileage", data.mileage]]) {
    if (!value) continue;
    const lines = wrap(value, 43, 9);
    text(label!, 110, vehicleY, 9, true, muted);
    for (const line of lines) { text(line, 150, vehicleY, 9); vehicleY += 4.3; }
  }
  y = Math.max(y, vehicleY) + 7;
  text(`Proforma no. ${data.number}`, right, y, 8, true, muted, "right");
  y += 4;
  ensure(20);
  tableHeader();
  data.lines.forEach((line, index) => {
    const description = wrap(line.description + (line.hs ? `\nHS ${line.hs}` : ""), 76, 10);
    const rate = wrap(formatMoney(line.rate), 31, 9);
    const amount = wrap(formatMoney(line.total), 32, 9, true);
    const count = Math.max(description.length, rate.length, amount.length);
    const height = Math.max(9, count * 4.5 + 4);
    if (y + height > bottom && height < 240) { nextPage(); tableHeader(); }
    // Extremely long descriptions continue on the next page.
    let offset = 0;
    while (offset < count) {
      if (bottom - y < 9) { nextPage(); tableHeader(); }
      const take = Math.min(count - offset, Math.max(1, Math.floor((bottom - y - 4) / 4.5)));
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
      if (offset < count) { nextPage(); tableHeader(); }
    }
  });
  ensure(28);
  for (const [label, value] of [
    ["Subtotal", formatMoney(data.subtotal)],
    [data.vatEnabled ? "VAT (18%)" : "VAT (exempt/export)", data.vatEnabled ? formatMoney(data.vat) : "Not applicable"],
    ["Grand total", formatMoney(data.total)],
  ]) {
    y += 7;
    text(label, left + 3, y, 10, true, muted);
    text(value, right - 3, y, 10, true, label === "Grand total" ? orange : ink, "right");
    rule(y + 2);
  }
  y += 9;
  ensure(12);
  text("AMOUNT IN WORDS", left, y, 8, true, muted);
  y += 5;
  for (const line of wrap(amountInWordsUGX(data.total), right - left, 10, true)) {
    ensure(5); text(line, left, y, 10, true); y += 5;
  }
  const payments = [data.business.mtn && `MTN MoMo: ${data.business.mtn}`, data.business.airtel && `Airtel Money: ${data.business.airtel}`].filter((v): v is string => Boolean(v));
  if (payments.length) {
    y += 4; ensure(12); rule(y); y += 5;
    text("Mobile Money payment details", left, y, 10, true); y += 5;
    for (const payment of payments) for (const line of wrap(payment, right - left, 10)) {
      ensure(5); text(line, left, y, 10, false, muted); y += 5;
    }
  }
  ensure(22);
  y += 15;
  pdf.setDrawColor(...muted);
  pdf.line(145, y, right, y);
  text("Authorized signature", 171, y + 5, 8, true, muted, "center");
  for (const line of wrap(`For ${data.business.name}`, 52, 9, true)) {
    y += 4.5; text(line, 171, y + 5, 9, true, ink, "center");
  }
  return pdf;
}

async function readLogo(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = window.setTimeout(() => resolve(null), 5000);
    image.crossOrigin = "anonymous";
    image.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 300;
        const scale = 300 / Math.max(image.naturalWidth, image.naturalHeight);
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
        canvas.getContext("2d")?.drawImage(image, (300 - w) / 2, (300 - h) / 2, w, h);
        resolve(canvas.toDataURL("image/png"));
      } catch { resolve(null); }
    };
    image.onerror = () => { window.clearTimeout(timer); resolve(null); };
    image.src = url;
  });
}
