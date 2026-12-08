"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export type BusinessProfile = {
  id: string;
  user_id: string | null;
  name: string;
  tin: string | null;
  address: string;
  phone: string;
  email: string | null;
  logo_url: string | null;
  default_currency: "UGX" | "USD" | "EUR" | "KES";
  default_vat_enabled: boolean;
  momo_mtn_code: string | null;
  momo_airtel_code: string | null;
  bank_name: string | null;
  bank_branch: string | null;
  bank_account: string | null;
  swift_code: string | null;
  created_at: string;
};

type Props = {
  initial: BusinessProfile | null;
};

const inputClass = "field-control mt-1";

const labelClass = "block text-sm font-semibold text-secondary";

export default function BusinessProfileForm({ initial }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [tin, setTin] = useState(initial?.tin ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [momoMtn, setMomoMtn] = useState(initial?.momo_mtn_code ?? "");
  const [momoAirtel, setMomoAirtel] = useState(initial?.momo_airtel_code ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch("/api/business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          tin: tin.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim(),
          momo_mtn: momoMtn.trim(),
          momo_airtel: momoAirtel.trim(),
        }),
      });

      const result = (await res.json()) as { error?: string; success?: boolean };
      if (!res.ok || result.error) {
        throw new Error(result.error ?? "Something went wrong. Please try again.");
      }

      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the business profile.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="surface-card p-5 sm:p-6">
        <h2 className="text-base font-bold text-primary">
          Business details
        </h2>
        <p className="mt-1 text-sm text-muted">
          Shown in the header of every proforma PDF.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="name" className={labelClass}>
              Business name
            </label>
            <input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kampala Supplies Ltd"
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tin" className={labelClass}>
              TIN <span className="text-muted">(optional)</span>
              </label>
              <input
                id="tin"
                value={tin}
                onChange={(e) => setTin(e.target.value)}
                placeholder="100XXXXXXXX"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>
                Phone
              </label>
              <input
                id="phone"
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+256 7XX XXX XXX"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="address" className={labelClass}>
              Address
            </label>
            <input
              id="address"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Plot 12, Kampala Road, Kampala"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="email" className={labelClass}>
              Email <span className="text-muted">(optional)</span>
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hello@kito.ug"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="surface-card p-5 sm:p-6">
        <h2 className="text-base font-bold text-primary">
          Payment (Mobile Money)
        </h2>
        <p className="mt-1 text-sm text-muted">
          Printed on the PDF and in the WhatsApp message so clients pay faster.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="momoMtn" className={labelClass}>
              MTN MoMo code <span className="text-muted">(optional)</span>
            </label>
            <input
              id="momoMtn"
              value={momoMtn}
              onChange={(e) => setMomoMtn(e.target.value)}
              placeholder="*165*3*123456#"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="momoAirtel" className={labelClass}>
              Airtel Money code{" "}
              <span className="text-muted">(optional)</span>
            </label>
            <input
              id="momoAirtel"
              value={momoAirtel}
              onChange={(e) => setMomoAirtel(e.target.value)}
              placeholder="*185*9*789012#"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      {saved && (
        <p role="status" className="rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-emerald-200">
          Profile saved.
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="button-primary w-full sm:w-auto"
      >
        {loading ? "Saving…" : initial ? "Save changes" : "Save profile"}
      </button>
    </form>
  );
}
