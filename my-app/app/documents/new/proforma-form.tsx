"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { calculateTotals, formatMoney } from "@/lib/proforma";
import OptionPicker from "@/app/components/option-picker";
import ItemPredictionInput from "./item-prediction-input";

export type ClientOption = { id: string; name: string; tin: string | null; phone: string | null; address: string | null };
export type ItemOption = { id: string; description: string; unit_price: number; hs_code: string | null; unit: string | null };
type Line = { item_id: string | null; description: string; hs_code: string; quantity: number | ""; unit_price: number | "" };
export type ProformaFormInitialData = {
  clientId: string;
  lines: Line[];
  vatEnabled: boolean;
  vehicle: string;
  registrationNumber: string;
  mileage: string;
  notes: string;
};
const blankLine = (): Line => ({ item_id: null, description: "", hs_code: "", quantity: 1, unit_price: "" });
const inputClass = "field-control min-w-0";
const numericValue = (value: number | "") => value === "" ? 0 : value;

export default function ProformaForm({ clients, items, documentId, initialData }: {
  clients: ClientOption[];
  items: ItemOption[];
  documentId?: string;
  initialData?: ProformaFormInitialData;
}) {
  const router = useRouter();
  const editing = Boolean(documentId && initialData);
  const [clientId, setClientId] = useState(initialData?.clientId ?? clients[0]?.id ?? "");
  const [lines, setLines] = useState<Line[]>(initialData?.lines.length ? initialData.lines : [blankLine()]);
  const [vatEnabled, setVatEnabled] = useState(initialData?.vatEnabled ?? true);
  const [vehicle, setVehicle] = useState(initialData?.vehicle ?? "");
  const [registrationNumber, setRegistrationNumber] = useState(initialData?.registrationNumber ?? "");
  const [mileage, setMileage] = useState(initialData?.mileage ?? "");
  const [notes, setNotes] = useState(initialData?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const totals = useMemo(() => calculateTotals(lines.map((line) => ({
    quantity: numericValue(line.quantity),
    unit_price: numericValue(line.unit_price),
  })), vatEnabled), [lines, vatEnabled]);

  function changeLine(index: number, changes: Partial<Line>) {
    setLines((current) => current.map((line, i) => i === index ? { ...line, ...changes } : line));
  }
  function chooseItem(index: number, itemId: string) {
    if (!itemId) { changeLine(index, { item_id: null }); return; }
    const item = items.find((candidate) => candidate.id === itemId);
    if (item) changeLine(index, { item_id: item.id, description: item.description, hs_code: item.hs_code ?? "", unit_price: Number(item.unit_price) });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null);
    const describedLines = lines.filter((line) => line.description.trim());
    if (!describedLines.length) { setError("Add at least one described item or service."); return; }
    if (describedLines.some((line) => line.quantity === "" || line.unit_price === "" || line.quantity <= 0 || line.unit_price < 0)) {
      setError("Enter a positive quantity and a price for every item. Prices cannot be negative.");
      return;
    }
    const validLines = describedLines.map((line) => ({
      ...line,
      quantity: numericValue(line.quantity),
      unit_price: numericValue(line.unit_price),
    }));
    setSaving(true);
    try {
      const response = await fetch(documentId ? `/api/documents/${documentId}` : "/api/documents", { method: documentId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, vatEnabled, notes, vehicle, registrationNumber, mileage, lines: validLines }) });
      const result = await response.json() as { id?: string; error?: string };
      if (!response.ok || !result.id) throw new Error(result.error ?? "Could not save the proforma.");
      router.push(`/documents/${result.id}`); router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the proforma."); setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div className="space-y-6">
        <section className="surface-card p-5 sm:p-6">
          <h2 className="font-bold">Customer and terms</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold text-secondary">Customer<OptionPicker label="Customer" value={clientId} options={clients.map((client) => ({ value: client.id, label: client.name }))} placeholder="Choose a customer" onChange={setClientId} /></label>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-semibold text-secondary">Vehicle<input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="Toyota Hiace" className={inputClass} /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-secondary">Registration number<input value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="UBH 123X" className={inputClass} /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-secondary">Mileage<input value={mileage} onChange={(e) => setMileage(e.target.value)} placeholder="120,000 km" className={inputClass} /></label>
          </div>
        </section>

        <section className="surface-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Items and services</h2><p className="mt-1 text-sm text-muted">Start typing for parts and service suggestions, select a saved product, or enter a custom item. New items are saved to your library with this proforma.</p></div><button type="button" onClick={() => setLines((current) => [...current, blankLine()])} className="button-secondary">+ Add line</button></div>
          <div className="mt-5 space-y-4">
            {lines.map((line, index) => <div key={index} className="rounded-xl border border-border-subtle bg-surface/60 p-4">
              <div className="mb-3 flex items-center justify-between"><span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-muted">Line {String(index + 1).padStart(2, "0")}</span>{lines.length > 1 && <button type="button" onClick={() => setLines((current) => current.filter((_, i) => i !== index))} className="min-h-11 px-2 text-xs font-semibold text-danger hover:underline">Remove</button>}</div>
              {items.length > 0 && <label className="mb-3 grid gap-1.5 text-xs font-semibold text-secondary">Saved product<OptionPicker label="Saved product" value={line.item_id ?? ""} options={[{ value: "", label: "Custom item / service" }, ...items.map((item) => ({ value: item.id, label: item.unit ? `${item.description} · ${item.unit}` : item.description }))]} placeholder="Custom item / service" onChange={(itemId) => chooseItem(index, itemId)} /></label>}
              <label className="grid gap-1.5 text-xs font-semibold text-secondary">Description<ItemPredictionInput value={line.description} onChange={(description) => changeLine(index, { description, item_id: null })} className={inputClass} /></label>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <label className="grid gap-1.5 text-xs font-semibold text-secondary">Qty<input type="number" min="0.001" step="0.001" value={line.quantity} onChange={(e) => changeLine(index, { quantity: e.target.value === "" ? "" : Number(e.target.value) })} className={`${inputClass} font-mono tabular-nums`} required /></label>
                <label className="col-span-2 grid gap-1.5 text-xs font-semibold text-secondary">Unit price (UGX)<input type="number" min="0" step="1" value={line.unit_price} onChange={(e) => changeLine(index, { unit_price: e.target.value === "" ? "" : Number(e.target.value) })} className={`${inputClass} font-mono tabular-nums`} required /></label>
              </div>
              <p className="mt-3 text-right text-xs font-semibold text-secondary">Line total: <span className="font-mono tabular-nums text-primary">{formatMoney(numericValue(line.quantity) * numericValue(line.unit_price))}</span></p>
            </div>)}
          </div>
          <label className="mt-5 grid gap-1.5 text-sm font-semibold text-secondary">Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={`${inputClass} py-3`} placeholder="Optional note for this customer" /></label>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6">
        <section className="surface-card p-5 sm:p-6">
          <h2 className="font-bold">Summary</h2>
          <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-surface/75 p-3 text-sm"><input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--accent-primary)]" /><span><strong className="block">VAT at 18%</strong><span className="text-xs text-muted">Calculated on the subtotal</span></span></label>
          <dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-secondary">Subtotal</dt><dd className="font-mono tabular-nums">{formatMoney(totals.subtotal)}</dd></div><div className="flex justify-between gap-3"><dt className="text-secondary">VAT {vatEnabled ? "(18%)" : "(exempt/export)"}</dt><dd className="font-mono tabular-nums">{vatEnabled ? formatMoney(totals.vat) : "Not applicable"}</dd></div><div className="flex justify-between gap-3 border-t border-border-subtle pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-mono font-bold tabular-nums text-accent">{formatMoney(totals.total)}</dd></div></dl>
          {error && <p role="alert" className="mt-4 rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
          {editing && <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-5 text-secondary">Saving updates this proforma and its preview. Any PDF already shared with a customer cannot be recalled.</p>}
          <button type="submit" disabled={saving} className="button-primary mt-5 w-full">{saving ? (editing ? "Saving changes…" : "Saving proforma…") : (editing ? "Save changes" : "Save proforma")}</button>
        </section>
        <p className="px-2 text-xs leading-5 text-muted">A sequential proforma number is assigned when you save. You can print or save as PDF after.</p>
      </aside>
    </form>
  );
}
