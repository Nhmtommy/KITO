import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import AppShell from "@/app/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { amountInWordsUGX, formatMoney } from "@/lib/proforma";
import PrintButton from "./print-button";
import DownloadPdfButton from "./download-pdf-button";
import DeleteProformaButton from "./delete-proforma-button";
import ConfirmProformaButton from "./confirm-proforma-button";
import { getWorkspaceAccess, isManagerRole, requireAuthenticatedUser } from "@/lib/business";
import A4Preview from "../a4-preview";

/* eslint-disable @next/next/no-img-element -- Business logos are stored in Supabase Storage. */

export const instant = false;

type Proforma = {
  id: string; number: string; status: string; created_at: string; created_by: string | null; subtotal: number; vat_amount: number; vehicle: string | null; registration_number: string | null; mileage: string | null;
  total: number; vat_enabled: boolean; notes: string | null;
  client: { name: string; tin: string | null; phone: string | null; address: string | null } | null;
  lines: Array<{ id: string; order: number; description: string; quantity: number; unit_price: number; line_total: number; hs_code: string | null }>;
};
type Business = { id: string; name: string; tin: string | null; address: string; phone: string; email: string | null; logo_url: string | null; momo_mtn_code: string | null; momo_airtel_code: string | null };

export default async function ProformaPage({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const currentUser = await requireAuthenticatedUser(supabase);
  const access = await getWorkspaceAccess(supabase, currentUser.id);
  if (!access) redirect("/settings");
  const workspace = access.business;
  const [{ data: businessData }, { data: paymentData }] = await Promise.all([
    supabase.from("businesses").select("id,name,tin,address,phone,email,logo_url").eq("id", workspace.id).maybeSingle(),
    supabase.from("business_public_payment").select("momo_mtn_code,momo_airtel_code").eq("business_id", workspace.id).maybeSingle(),
  ]);
  if (!businessData) redirect("/settings");
  const business = { ...businessData, momo_mtn_code: paymentData?.momo_mtn_code ?? null, momo_airtel_code: paymentData?.momo_airtel_code ?? null } as Business;
  const { data: documentData, error: documentError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", id)
    .eq("business_id", workspace.id)
    .maybeSingle();
  if (documentError) throw new Error(`Could not load proforma: ${documentError.message}`);
  if (!documentData) notFound();

  const [{ data: clientData, error: clientError }, { data: lineData, error: lineError }] = await Promise.all([
    supabase.from("clients").select("name, tin, phone, address")
      .eq("id", documentData.client_id).eq("business_id", workspace.id).maybeSingle(),
    supabase.from("document_lines").select("*")
      .eq("document_id", id).eq("business_id", workspace.id).order("order", { ascending: true }),
  ]);
  if (clientError) throw new Error(`Could not load the proforma customer: ${clientError.message}`);
  if (lineError) throw new Error(`Could not load proforma items: ${lineError.message}`);
  const doc = { ...documentData, client: clientData, lines: lineData ?? [] } as unknown as Proforma;
  const issueDate = new Date(doc.created_at).toLocaleDateString("en-UG", { dateStyle: "long", timeZone: "UTC" });
  const compactRows = doc.lines.length >= 5;
  const pdfData = {
    number: doc.number, date: issueDate, customer: doc.client?.name ?? "Customer",
    vehicle: doc.vehicle, registration: doc.registration_number, mileage: doc.mileage,
    subtotal: Number(doc.subtotal), vat: Number(doc.vat_amount), vatEnabled: doc.vat_enabled, total: Number(doc.total),
    lines: doc.lines.map((line) => ({ description: line.description, hs: line.hs_code, quantity: Number(line.quantity), rate: Number(line.unit_price), total: Number(line.line_total) })),
    business: { name: business.name, address: business.address, phone: business.phone, email: business.email, tin: business.tin, logo: business.logo_url, mtn: business.momo_mtn_code, airtel: business.momo_airtel_code },
  };

  return (
    <AppShell
      active="/documents"
      eyebrow={business.name}
      businessName={business.name}
      businessLogoUrl={business.logo_url}
      title="Proforma preview"
      description={`${doc.number} · Date ${issueDate}`}
      action={<div className="flex flex-wrap justify-end gap-2">
        {isManagerRole(access.role) && ["draft", "sent", "viewed"].includes(doc.status) && <ConfirmProformaButton id={doc.id} number={doc.number} />}
        {(isManagerRole(access.role) || (doc.created_by === currentUser.id && ["draft", "sent", "viewed"].includes(doc.status))) && <><Link href={`/documents/${doc.id}/edit`} className="button-secondary !min-h-11">Edit</Link><DeleteProformaButton id={doc.id} number={doc.number} /></>}
        <DownloadPdfButton data={pdfData} /><PrintButton data={pdfData} />
      </div>}
    >
      <A4Preview>
        <article data-proforma-document className="min-h-[1123px] w-[794px] overflow-hidden rounded-lg bg-white px-12 py-12 text-zinc-900 shadow-2xl print:min-h-0 print:w-auto print:overflow-visible print:rounded-none print:px-8 print:py-8 print:shadow-none">
            <div className="min-h-[289px] print:min-h-[289px]">
            <header className="grid grid-cols-[80px_minmax(0,1fr)_auto] items-start gap-4 border-b-2 border-orange-600 pb-5">
              <div className="flex w-20 shrink-0 items-center justify-center">
                {business.logo_url && (
                  <div className="grid h-20 w-20 shrink-0 place-items-center">
                    <img src={business.logo_url} alt={`${business.name} logo`} crossOrigin="anonymous" className="max-h-20 max-w-20 object-contain" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 text-center">
                <p className="break-words text-[26px] font-bold tracking-tight">{business.name}</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm leading-5 text-zinc-700">{business.address}</p>
                <p className="mt-1 break-words text-sm text-zinc-700">Tel: {business.phone}{business.email ? ` · ${business.email}` : ""}</p>
              </div>
              <p className="pt-2 text-right font-mono text-[15px] font-bold text-red-700">{doc.number}</p>
            </header>
            <div className="mb-5 mt-3 grid grid-cols-3 items-start gap-2 border-b border-zinc-200 pb-3 text-xs">
              <p className="pt-1 text-left">{business.tin && <><span className="font-bold text-zinc-700">TIN:</span> {business.tin}</>}</p>
              <div className="min-w-0 text-center">
                <p className="text-[15px] font-bold uppercase tracking-[0.12em] text-orange-700">Proforma invoice</p>
              </div>
              <p className="pt-1 text-right"><span className="font-bold uppercase tracking-wide text-orange-700">Date</span><span className="mx-1 text-zinc-300">·</span><span className="font-medium text-zinc-800">{issueDate}</span></p>
            </div>
            <section className="mb-7 grid grid-cols-2 items-start gap-8">
              <div className="min-w-0 pt-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-orange-700">PI TO:</p>
                <p className="mt-2 break-words text-sm font-semibold">{doc.client?.name ?? "Customer"}</p>
              </div>
              <div className="min-w-0">
                <table className="w-full table-fixed border-collapse border border-zinc-300 text-[15px]">
                  <tbody>
                    <tr><th colSpan={2} className="border-b border-zinc-300 px-2 py-1 text-left text-base font-bold">Vehicle details</th></tr>
                    {doc.vehicle && <tr className="border-b border-zinc-200"><th className="w-2/5 border-r border-zinc-200 px-2 py-1 text-left font-semibold text-zinc-600">Vehicle</th><td className="break-words px-2 py-1 font-medium">{doc.vehicle}</td></tr>}
                    {doc.registration_number && <tr className="border-b border-zinc-200"><th className="w-2/5 border-r border-zinc-200 px-2 py-1 text-left font-semibold text-zinc-600">Registration</th><td className="break-words px-2 py-1 font-medium">{doc.registration_number}</td></tr>}
                    {doc.mileage && <tr><th className="w-2/5 border-r border-zinc-200 px-2 py-1 text-left font-semibold text-zinc-600">Mileage</th><td className="break-words px-2 py-1 font-medium">{doc.mileage}</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
            </div>
            <div className="min-h-[562px] border border-zinc-400">
            <table data-proforma-items className="w-full border-collapse text-sm">
              <thead><tr className="border-b border-zinc-400 text-left text-xs font-extrabold uppercase tracking-wide text-zinc-900"><th className="w-10 border-r border-zinc-300 px-2 py-3 text-center">No.</th><th className="border-r border-zinc-300 px-3 py-3">Item / service</th><th className="w-20 border-r border-zinc-300 px-2 py-3 text-right">Quantity</th><th className="w-32 border-r border-zinc-300 px-2 py-3 text-right">Rate</th><th className="w-36 px-3 py-3 text-right">Amount</th></tr></thead>
              <tbody>{doc.lines.sort((a, b) => a.order - b.order).map((line, index) => <tr key={line.id} className="break-inside-avoid border-b border-zinc-300"><td className={`border-r border-zinc-300 px-2 text-center font-mono text-xs text-zinc-500 ${compactRows ? "py-0.5" : "py-1"}`}>{String(index + 1).padStart(2, "0")}</td><td className={`border-r border-zinc-300 px-3 ${compactRows ? "py-0.5" : "py-1"}`}>{line.description}{line.hs_code && <span className="block text-xs text-zinc-500">HS {line.hs_code}</span>}</td><td className={`border-r border-zinc-300 px-2 text-right tabular-nums ${compactRows ? "py-0.5" : "py-1"}`}>{Number(line.quantity).toLocaleString("en-UG")}</td><td className={`border-r border-zinc-300 px-2 text-right tabular-nums ${compactRows ? "py-0.5" : "py-1"}`}>{formatMoney(Number(line.unit_price))}</td><td className={`px-3 text-right font-medium tabular-nums ${compactRows ? "py-0.5" : "py-1"}`}>{formatMoney(Number(line.line_total))}</td></tr>)}</tbody>
            </table>
            </div>
            <section data-proforma-totals className="mt-2 font-mono text-sm tabular-nums">
              <table className="w-full border-collapse"><tbody>
                <tr className="border-b border-zinc-300"><th scope="row" className="px-3 py-1 text-left font-semibold text-zinc-600">Subtotal</th><td className="px-3 py-1 text-right font-semibold">{formatMoney(Number(doc.subtotal))}</td></tr>
                <tr className="border-b border-zinc-300"><th scope="row" className="px-3 py-1 text-left font-semibold text-zinc-600">VAT ({doc.vat_enabled ? "18%" : "exempt/export"})</th><td className="px-3 py-1 text-right font-semibold">{doc.vat_enabled ? formatMoney(Number(doc.vat_amount)) : "Not applicable"}</td></tr>
                <tr className="border-t-2 border-zinc-500 text-base"><th scope="row" className="px-3 py-2 text-left font-bold">Grand total</th><td className="px-3 py-2 text-right font-bold text-orange-800">{formatMoney(Number(doc.total))}</td></tr>
              </tbody></table>
            </section>
            <section aria-label="Total amount in words" data-proforma-summary className="mt-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Amount in words</p>
              <p className="mt-1 text-sm font-semibold leading-6 text-zinc-900">{amountInWordsUGX(Number(doc.total))}</p>
            </section>
            {(business.momo_mtn_code || business.momo_airtel_code) && <section className="mt-2 text-sm"><p className="font-semibold">Mobile Money payment details</p><div className="flex flex-wrap gap-x-8 gap-y-1 text-zinc-600">{business.momo_mtn_code && <p>MTN MoMo: {business.momo_mtn_code}</p>}{business.momo_airtel_code && <p>Airtel Money: {business.momo_airtel_code}</p>}</div></section>}
            <section data-proforma-signature className="mt-3 flex justify-end break-inside-avoid">
              <div className="w-64 text-center">
                <div className="h-8 border-b border-zinc-500" />
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">Authorized signature</p>
                <p className="mt-1 text-xs font-semibold text-zinc-800">For {business.name}</p>
              </div>
            </section>
        </article>
      </A4Preview>
      <style>{`@media print { @page { size: A4; margin: 8mm; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }`}</style>
    </AppShell>
  );
}

