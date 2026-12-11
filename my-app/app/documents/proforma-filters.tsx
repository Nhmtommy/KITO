"use client";

import Link from "next/link";
import { useState } from "react";

export type ProformaFiltersValue = {
  by?: string;
  from?: string;
  to?: string;
  customer?: string;
  registration?: string;
  minTotal?: string;
  maxTotal?: string;
};

export default function ProformaFilters({ customers, values }: {
  customers: { id: string; name: string }[];
  values: ProformaFiltersValue;
}) {
  const [by, setBy] = useState(values.by ?? "date");

  return <form method="get" className="surface-card mb-6 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
    <label className="grid gap-1.5 text-xs font-semibold text-secondary">Search by
      <select name="by" value={by} onChange={(event) => setBy(event.target.value)} className="field-control">
        <option value="date">Date</option>
        <option value="customer">Customer</option>
        <option value="registration">Registration number</option>
        <option value="total">Grand total range</option>
      </select>
    </label>
    {by === "date" && <>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">From date<input type="date" name="from" defaultValue={values.from ?? ""} className="field-control" /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">To date<input type="date" name="to" defaultValue={values.to ?? ""} className="field-control" /></label>
    </>}
    {by === "customer" && <label className="grid gap-1.5 text-xs font-semibold text-secondary">Customer
      <select name="customer" defaultValue={values.customer ?? ""} className="field-control"><option value="">Choose a customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select>
    </label>}
    {by === "registration" && <label className="grid gap-1.5 text-xs font-semibold text-secondary">Registration number<input name="registration" defaultValue={values.registration ?? ""} placeholder="e.g. UBA 123A" className="field-control" /></label>}
    {by === "total" && <>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Minimum grand total (UGX)<input type="number" min="0" step="1" name="minTotal" defaultValue={values.minTotal ?? ""} placeholder="No minimum" className="field-control" /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-secondary">Maximum grand total (UGX)<input type="number" min="0" step="1" name="maxTotal" defaultValue={values.maxTotal ?? ""} placeholder="No maximum" className="field-control" /></label>
    </>}
    <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-4"><button type="submit" className="button-primary">Search proformas</button><Link href="/documents" className="button-secondary">Clear search</Link></div>
  </form>;
}
