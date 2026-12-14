export const VAT_RATE = 0.18;
export const PROFORMA_DISCLAIMER =
  "PROFORMA INVOICE — NOT A TAX INVOICE. This document is a preliminary estimate prepared for the recipient and does not constitute a demand for payment, a tax invoice, or a fiscal receipt. It is not valid for VAT claims or URA reporting. Upon acceptance and payment, a valid fiscal invoice will be issued.";

export function formatMoney(value: number): string {
  const amount = Number.isFinite(value) ? Math.round(value) : 0;
  return `UGX\u00a0${new Intl.NumberFormat("en-UG", { maximumFractionDigits: 0 }).format(amount)}`;
}

export function formatProformaStatus(status: string): string {
  if (["draft", "sent", "viewed"].includes(status)) return "Pending";
  if (["accepted", "converted"].includes(status)) return "Confirmed";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

const smallNumberWords = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const tensWords = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function underThousandWords(value: number): string {
  const parts: string[] = [];
  if (value >= 100) {
    parts.push(`${smallNumberWords[Math.floor(value / 100)]} hundred`);
    value %= 100;
  }
  if (value >= 20) {
    const tens = tensWords[Math.floor(value / 10)];
    const ones = value % 10;
    parts.push(ones ? `${tens}-${smallNumberWords[ones]}` : tens);
  } else if (value > 0 || parts.length === 0) {
    parts.push(smallNumberWords[value]);
  }
  return parts.join(" ");
}

export function amountInWordsUGX(value: number): string {
  let amount = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  if (amount === 0) return "Zero Uganda shillings only";

  const scales = ["", "thousand", "million", "billion", "trillion"];
  const groups: string[] = [];
  let scaleIndex = 0;
  while (amount > 0 && scaleIndex < scales.length) {
    const group = amount % 1000;
    if (group) groups.unshift(`${underThousandWords(group)}${scales[scaleIndex] ? ` ${scales[scaleIndex]}` : ""}`);
    amount = Math.floor(amount / 1000);
    scaleIndex += 1;
  }
  if (amount > 0) return "Amount too large to write in words";
  return `${groups.join(" ")} Uganda shillings only`;
}

export function calculateTotals(lines: Array<{ quantity: number; unit_price: number }>, vatEnabled: boolean) {
  const subtotal = Math.round(lines.reduce((sum, line) => sum + line.quantity * line.unit_price, 0) * 100) / 100;
  const vat = vatEnabled ? Math.round(subtotal * VAT_RATE * 100) / 100 : 0;
  return { subtotal, vat, total: subtotal + vat };
}
