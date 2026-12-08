export const VAT_RATE = 0.18;
export const PROFORMA_DISCLAIMER =
  "PROFORMA INVOICE — NOT A TAX INVOICE. This document is a preliminary estimate prepared for the recipient and does not constitute a demand for payment, a tax invoice, or a fiscal receipt. It is not valid for VAT claims or URA reporting. All prices are valid until the stated date, after which a new proforma must be requested. Upon acceptance and payment, a valid fiscal invoice will be issued.";

export function formatMoney(value: number): string {
  const amount = Number.isFinite(value) ? Math.round(value) : 0;
  return `UGX\u00a0${new Intl.NumberFormat("en-UG", { maximumFractionDigits: 0 }).format(amount)}`;
}

export function calculateTotals(lines: Array<{ quantity: number; unit_price: number }>, vatEnabled: boolean) {
  const subtotal = Math.round(lines.reduce((sum, line) => sum + line.quantity * line.unit_price, 0) * 100) / 100;
  const vat = vatEnabled ? Math.round(subtotal * VAT_RATE * 100) / 100 : 0;
  return { subtotal, vat, total: subtotal + vat };
}
