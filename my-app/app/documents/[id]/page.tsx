import { notFound, redirect } from "next/navigation";
import AppShell from "@/app/components/app-shell";
import { createClient, isLocalWorkspaceEnabled } from "@/lib/supabase/server";
import { formatMoney, PROFORMA_DISCLAIMER } from "@/lib/proforma";
import PrintButton from "./print-button";
import { getWorkspaceBusiness } from "@/lib/business";
import A4Preview from "../a4-preview";

/* eslint-disable @next/next/no-img-element -- Business logos are stored in Supabase Storage. */

export const instant = false;

type Proforma = {
  id: string; number: string; status: string; valid_until: string; subtotal: number; vat_amount: number; vehicle: string | null; registration_number: string | null; mileage: string | null;
  total: number; vat_enabled: boolean; notes: string | null;
  client: { name: string; tin: string | null; phone: string | null; address: string | null } | null;
  lines: Array<{ id: string; order: number; description: string; quantity: number; unit_price: number; line_total: number; hs_code: string | null }>;
};
type Business = { id: string; name: string; tin: string | null; address: string; phone: string; email: string | null; logo_url: string | null; momo_mtn_code: string | null; momo_airtel_code: string | null };

export default async function ProformaPage({ params }: PageProps<"/documents/[id]">) {
  if (!isLocalWorkspaceEnabled()) redirect("/");
  const { id } = await params;
  const supabase = await createClient();
  const workspace = await getWorkspaceBusiness(supabase);
  if (!workspace) redirect("/settings");
  const { data: businessData } = await supabase.from("businesses").select("*").eq("id", workspace.id).maybeSingle();
  if (!businessData) redirect("/settings");
  const business = businessData as Business;
  const { data } = await supabase.from("documents").select("*, client:clients(name, tin, phone, address), lines:document_lines(*)").eq("id", id).eq("business_id", workspace.id).maybeSingle();
  if (!data) notFound();
  const doc = data as unknown as Proforma;
  const whatsappText = [
    `Please find proforma ${doc.number} from ${business.name}.`,
    `Total: ${formatMoney(Number(doc.total))}. Valid until ${new Date(doc.valid_until).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}.`,
    business.momo_mtn_code ? `MTN MoMo: ${business.momo_mtn_code}` : "",
    business.momo_airtel_code ? `Airtel Money: ${business.momo_airtel_code}` : "",
  ].filter(Boolean).join("\n");

  return (
    <AppShell
      active="/dashboard"
      eyebrow={business.name}
      title="Proforma preview"
      description={`${doc.number} · Valid until ${new Date(doc.valid_until).toLocaleDateString("en-UG", { dateStyle: "medium", timeZone: "UTC" })}`}
      action={<div className="flex gap-2"><a href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp" title="Share on WhatsApp" className="button-secondary !min-h-11 !w-11 !p-0"><WhatsAppIcon /></a><PrintButton /></div>}
    >
      <A4Preview>
        <article className="relative min-h-[1123px] w-[794px] overflow-hidden rounded-lg bg-white px-14 py-14 text-zinc-900 shadow-2xl print:min-h-0 print:w-auto print:overflow-visible print:rounded-none print:p-10 print:shadow-none">
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[-32deg] whitespace-nowrap text-[clamp(34px,8vw,76px)] font-black tracking-widest text-zinc-200/70">NON-FISCAL</div>
          <div className="relative">
            <header className="flex justify-between gap-6 border-b-2 border-orange-600 pb-7">
              <div className="flex min-w-0 items-center gap-4">
                {business.logo_url && (
                  <div className="grid h-20 w-20 shrink-0 place-items-center">
                    <img src={business.logo_url} alt={`${business.name} logo`} className="max-h-20 max-w-20 object-contain" />
                  </div>
                )}
                <div>
                  <p className="text-2xl font-bold tracking-tight">{business.name}</p>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-zinc-600">{business.address}</p>
                  {business.tin && <p className="mt-1 text-sm text-zinc-600">TIN: {business.tin}</p>}
                  <p className="mt-1 text-sm text-zinc-600">{business.phone}{business.email ? ` · ${business.email}` : ""}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold tracking-[0.18em] text-orange-700">PROFORMA INVOICE</p>
                <p className="mt-3 font-mono text-lg font-bold tabular-nums">{doc.number}</p>
                <p className="mt-1 text-sm text-zinc-600">Status: {doc.status}</p>
              </div>
            </header>
            <section className="my-7 grid gap-5 border-b border-zinc-200 pb-6 sm:grid-cols-2"><div><p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Prepared for</p><p className="mt-2 font-semibold">{doc.client?.name ?? "Customer"}</p>{doc.client?.tin && <p className="text-sm text-zinc-600">TIN: {doc.client.tin}</p>}{doc.client?.address && <p className="whitespace-pre-line text-sm text-zinc-600">{doc.client.address}</p>}{doc.client?.phone && <p className="text-sm text-zinc-600">{doc.client.phone}</p>}</div><div className="sm:text-right"><p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Valid until</p><p className="mt-2 font-semibold">{new Date(doc.valid_until).toLocaleDateString("en-UG", { dateStyle: "long", timeZone: "UTC" })}</p>{[doc.vehicle, doc.registration_number, doc.mileage].filter(Boolean).length > 0 && <p className="mt-3 text-sm text-zinc-600">{[doc.vehicle, doc.registration_number, doc.mileage].filter(Boolean).join(" · ")}</p>}</div></section>
            <table className="w-full border-collapse text-sm"><thead><tr className="border-b-2 border-zinc-900 text-left text-xs uppercase tracking-wide text-zinc-600"><th className="py-3 pr-2">Description</th><th className="px-2 py-3 text-right">Qty</th><th className="px-2 py-3 text-right">Unit price</th><th className="py-3 pl-2 text-right">Amount</th></tr></thead><tbody>{doc.lines.sort((a, b) => a.order - b.order).map((line) => <tr key={line.id} className="border-b border-zinc-200"><td className="py-4 pr-2">{line.description}{line.hs_code && <span className="block text-xs text-zinc-500">HS {line.hs_code}</span>}</td><td className="px-2 py-4 text-right tabular-nums">{Number(line.quantity).toLocaleString("en-UG")}</td><td className="px-2 py-4 text-right tabular-nums">{formatMoney(Number(line.unit_price))}</td><td className="py-4 pl-2 text-right font-medium tabular-nums">{formatMoney(Number(line.line_total))}</td></tr>)}</tbody></table>
            <section className="ml-auto mt-6 w-full max-w-sm space-y-3 text-sm"><div className="flex justify-between"><span className="text-zinc-600">Subtotal</span><span className="font-mono font-medium tabular-nums">{formatMoney(Number(doc.subtotal))}</span></div><div className="flex justify-between"><span className="text-zinc-600">{doc.vat_enabled ? "VAT (18%)" : "VAT (exempt/export)"}</span><span className="font-mono font-medium tabular-nums">{doc.vat_enabled ? formatMoney(Number(doc.vat_amount)) : "Not applicable"}</span></div><div className="flex justify-between border-t-2 border-zinc-900 pt-3 text-base"><span className="font-bold">Total due</span><span className="font-mono font-bold tabular-nums">{formatMoney(Number(doc.total))}</span></div></section>
            {doc.notes && <p className="mt-7 whitespace-pre-line text-sm text-zinc-700"><strong>Notes:</strong> {doc.notes}</p>}
            {(business.momo_mtn_code || business.momo_airtel_code) && <section className="mt-8 rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm"><p className="font-semibold">Mobile Money payment</p>{business.momo_mtn_code && <p className="mt-1">MTN MoMo: {business.momo_mtn_code}</p>}{business.momo_airtel_code && <p className="mt-1">Airtel Money: {business.momo_airtel_code}</p>}</section>}
            <footer className="mt-10 border-t border-zinc-200 pt-5 text-xs leading-5 text-zinc-600"><p className="font-semibold text-zinc-800">{PROFORMA_DISCLAIMER}</p><p className="mt-4 text-center font-bold tracking-widest text-orange-800">PROFORMA INVOICE — NON-FISCAL</p></footer>
          </div>
        </article>
      </A4Preview>
      <style>{`@media print { @page { size: A4; margin: 12mm; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }`}</style>
    </AppShell>
  );
}

function WhatsAppIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 8.2c.2-.4.4-.4.7-.4h.4c.2 0 .3.1.4.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.3.6.8 1.1 1.4 1.5.2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.6-.1l1.5.7c.2.1.3.2.3.4 0 .3-.2 1.1-.6 1.4-.4.4-1 .6-1.6.5-.7-.1-1.6-.5-2.5-1.1-1.4-1-2.3-2.2-2.6-2.9-.3-.7-.3-1.4-.1-1.9.2-.4.5-.8.8-1Z" fill="currentColor"/></svg>;
}
