import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import A4Preview from "@/app/documents/a4-preview";
import { amountInWordsUGX, calculateTotals, formatMoney } from "@/lib/proforma";

export const instant = false;

const lines = [
  ["Engine oil", 6, 45000],
  ["Oil filter", 1, 35000],
  ["Air filter", 1, 85000],
  ["Front brake pads", 1, 380000],
  ["Rear brake pads", 1, 320000],
  ["Stabilizer bushes", 4, 60000],
  ["Shock absorbers", 4, 380000],
  ["Radiator cleaning", 1, 80000],
  ["Wiper blades (set)", 1, 120000],
  ["Wheel alignment", 1, 60000],
  ["Gearbox oil", 4, 26000],
  ["Release bearing", 1, 480000],
  ["Brake servo", 1, 1200000],
  ["Hub locks", 2, 650000],
  ["Upper suspension bushes", 4, 140000],
  ["Lower suspension bushes", 4, 140000],
  ["Suspension studs", 10, 11000],
  ["Workshop labour", 1, 180000],
  ["Brake fluid", 2, 45000],
  ["Engine mounting", 2, 175000],
  ["Fuel filter", 1, 95000],
  ["Differential oil", 3, 55000],
  ["Road test and inspection", 1, 75000],
  ["Electrical diagnostics", 1, 120000],
].map(([description, quantity, unitPrice]) => ({
  description: String(description),
  quantity: Number(quantity),
  unitPrice: Number(unitPrice),
  total: Number(quantity) * Number(unitPrice),
}));

const totals = calculateTotals(lines.map((line) => ({ quantity: line.quantity, unit_price: line.unitPrice })), true);
const issueDate = "11 December 2026";
const documentNumber = "PI-2026-ILLUSTRATION";

export default function ProformaExamplePage() {
  return (
    <AppShell
      active="/documents"
      eyebrow="Layout illustration"
      title="Multi-page proforma example"
      description="A fictional example showing compact item rows, repeated table headings, totals, and a signature area across two pages. This is not saved to your workspace."
      action={<Link href="/documents" className="button-secondary">Back to proformas</Link>}
    >
      <A4Preview>
        <article data-proforma-document className="min-h-[1123px] w-[794px] border-b-8 border-zinc-200 bg-white px-12 py-11 text-zinc-900 shadow-2xl print:min-h-0 print:w-auto print:border-0 print:px-10 print:py-9 print:shadow-none">
          <SampleHeader page="1 of 2" />
          <div className="mt-5 grid grid-cols-3 items-start gap-3 border-b border-zinc-200 pb-3 text-xs">
            <p><strong>TIN:</strong> 1000000000</p>
            <p className="text-center text-xs font-extrabold uppercase tracking-wide text-orange-700">Proforma invoice</p>
            <p className="text-right"><strong>Date:</strong> {issueDate}</p>
          </div>
          <section className="my-5 grid grid-cols-2 gap-8">
            <div><p className="text-[10px] font-bold uppercase tracking-wide text-orange-700">PI TO:</p><p className="mt-2 text-sm font-semibold">Example Fleet Services</p></div>
            <table className="w-full table-fixed border-collapse border border-zinc-300 text-[10px]">
              <tbody>
                <tr><th colSpan={2} className="border-b border-zinc-300 px-2 py-1.5 text-left text-xs font-bold">Vehicle details</th></tr>
                <tr className="border-b border-zinc-200"><th className="w-2/5 border-r border-zinc-200 px-2 py-1.5 text-left">Vehicle</th><td className="px-2 py-1.5">Toyota Land Cruiser</td></tr>
                <tr className="border-b border-zinc-200"><th className="border-r border-zinc-200 px-2 py-1.5 text-left">Registration</th><td className="px-2 py-1.5">UBA 727I</td></tr>
                <tr><th className="border-r border-zinc-200 px-2 py-1.5 text-left">Mileage</th><td className="px-2 py-1.5">200,000 km</td></tr>
              </tbody>
            </table>
          </section>
          <SampleTable rows={lines.slice(0, 14)} start={0} />
          <p className="mt-4 text-right text-[10px] text-zinc-500">Continues on page 2 · {documentNumber}</p>
        </article>

        <article data-proforma-document data-proforma-sample-page className="min-h-[1123px] w-[794px] bg-white px-12 py-11 text-zinc-900 shadow-2xl print:min-h-0 print:w-auto print:px-10 print:py-9 print:shadow-none">
          <SampleHeader page="2 of 2" continued />
          <p className="mb-3 mt-5 text-[10px] text-zinc-500">Continued · {documentNumber}</p>
          <SampleTable rows={lines.slice(14)} start={14} />
          <table className="mt-5 w-full border-collapse border border-zinc-400 text-sm">
            <tfoot className="font-mono tabular-nums">
              <tr className="border-b border-zinc-300"><th className="w-1/3 border-r border-zinc-300 px-3 py-2 text-left font-medium">Subtotal</th><td className="border-r border-zinc-300 px-3 py-2 font-medium">{formatMoney(totals.subtotal)}</td><td className="border-r border-zinc-300 px-3 py-2"></td><td className="border-r border-zinc-300 px-3 py-2"></td><td className="px-3 py-2"></td></tr>
              <tr className="border-b border-zinc-300"><th className="border-r border-zinc-300 px-3 py-2 text-left font-medium">VAT (18%)</th><td className="border-r border-zinc-300 px-3 py-2 font-medium">{formatMoney(totals.vat)}</td><td className="border-r border-zinc-300 px-3 py-2"></td><td className="border-r border-zinc-300 px-3 py-2"></td><td className="px-3 py-2"></td></tr>
              <tr className="border-t-2 border-zinc-500 text-base"><th className="border-r border-zinc-300 px-3 py-3 text-left font-bold">Grand total</th><td className="border-r border-zinc-300 px-3 py-3 font-bold text-orange-800">{formatMoney(totals.total)}</td><td className="border-r border-zinc-300 px-3 py-3"></td><td className="border-r border-zinc-300 px-3 py-3"></td><td className="px-3 py-3"></td></tr>
            </tfoot>
          </table>
          <section className="mt-4"><p className="text-[10px] font-bold uppercase tracking-wide text-zinc-600">Amount in words</p><p className="mt-1 text-sm font-semibold">{amountInWordsUGX(totals.total)}</p></section>
          <section className="mt-10 flex justify-end break-inside-avoid">
            <div className="w-64 text-center"><div className="h-14 border-b border-zinc-500"/><p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">Authorized signature</p><p className="mt-1 text-xs font-semibold">For Kito Example Workshop</p></div>
          </section>
        </article>
      </A4Preview>
      <style>{`@media print { @page { size: A4; margin: 12mm; } [data-proforma-sample-page] { break-before: page; page-break-before: always; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }`}</style>
    </AppShell>
  );
}

function SampleHeader({ page, continued = false }: { page: string; continued?: boolean }) {
  return <header className="flex items-center justify-between gap-6 border-b-2 border-orange-600 pb-4">
    <div><p className="text-xl font-bold tracking-tight">Kito Example Workshop</p><p className="mt-1 text-xs leading-5 text-zinc-600">Example Road · Kampala · 0700 000 000</p></div>
    <div className="text-right"><p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">{continued ? "Proforma invoice · continued" : "Illustration only"}</p><p className="mt-1 text-[10px] text-zinc-500">Page {page}</p></div>
  </header>;
}

function SampleTable({ rows, start }: { rows: typeof lines; start: number }) {
  return <table data-proforma-items className="w-full border-collapse border border-zinc-400 text-xs">
    <thead><tr className="border-b border-zinc-400 text-left text-xs font-extrabold text-zinc-900"><th className="w-10 border-r border-zinc-300 px-2 py-2 text-center">No.</th><th className="border-r border-zinc-300 px-3 py-2">Item / service</th><th className="w-20 border-r border-zinc-300 px-2 py-2 text-right">Quantity</th><th className="w-32 border-r border-zinc-300 px-2 py-2 text-right">Rate</th><th className="w-36 px-3 py-2 text-right">Amount</th></tr></thead>
    <tbody>{rows.map((line, index) => <tr key={line.description} className="break-inside-avoid border-b border-zinc-300"><td className="border-r border-zinc-300 px-2 py-3 text-center font-mono text-[10px] text-zinc-500">{String(start + index + 1).padStart(2, "0")}</td><td className="border-r border-zinc-300 px-3 py-3">{line.description}</td><td className="border-r border-zinc-300 px-2 py-3 text-right tabular-nums">{line.quantity}</td><td className="border-r border-zinc-300 px-2 py-3 text-right tabular-nums">{formatMoney(line.unitPrice)}</td><td className="px-3 py-3 text-right font-medium tabular-nums">{formatMoney(line.total)}</td></tr>)}</tbody>
  </table>;
}
