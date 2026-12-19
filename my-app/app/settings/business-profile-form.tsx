"use client";

/* eslint-disable @next/next/no-img-element -- Preview images are served from Supabase Storage. */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { authenticatedFetch } from "@/lib/supabase/authenticated-fetch";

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
  const [logoUrl, setLogoUrl] = useState(initial?.logo_url ?? null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [hasBusiness, setHasBusiness] = useState(Boolean(initial));
  const previewUrlRef = useRef<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [momoMtn, setMomoMtn] = useState(initial?.momo_mtn_code ?? "");
  const [momoAirtel, setMomoAirtel] = useState(initial?.momo_airtel_code ?? "");
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  function clearLogoPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setLogoPreview(null);
  }

  function selectLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    setError(null);
    if (file && !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setLogoFile(null);
      clearLogoPreview();
      event.currentTarget.value = "";
      setError("Choose a PNG, JPG, or WebP image.");
      return;
    }
    if (file && file.size > 2 * 1024 * 1024) {
      setLogoFile(null);
      clearLogoPreview();
      event.currentTarget.value = "";
      setError("Choose an image smaller than 2 MB.");
      return;
    }
    setLogoFile(file);
    clearLogoPreview();
    const previewUrl = file ? URL.createObjectURL(file) : null;
    previewUrlRef.current = previewUrl;
    setLogoPreview(previewUrl);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSavedMessage(null);
    try {
      const res = await authenticatedFetch("/api/business", {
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

      setHasBusiness(true);
      setSavedMessage("Business profile saved.");
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not save the business profile.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function uploadLogo() {
    if (!logoFile) return;
    if (!hasBusiness) {
      setError("Save your business profile before uploading its logo.");
      return;
    }

    setUploadingLogo(true);
    setError(null);
    setSavedMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", logoFile);
      const response = await authenticatedFetch("/api/business/logo", { method: "POST", body: formData });
      const result = (await response.json()) as { error?: string; logo_url?: string };
      if (!response.ok || !result.logo_url) {
        throw new Error(result.error ?? "Could not upload the business logo.");
      }
      setLogoUrl(result.logo_url);
      setLogoFile(null);
      if (logoInputRef.current) logoInputRef.current.value = "";
      clearLogoPreview();
      setSavedMessage("Logo uploaded. It is now saved with your business profile.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not upload the business logo.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function removeLogo() {
    const confirmed = window.confirm(
      "Remove this logo from Supabase Storage and the business profile? Existing proforma previews and reprints will also stop showing it. The proformas themselves will remain saved."
    );
    if (!confirmed) return;

    setRemovingLogo(true);
    setError(null);
    setSavedMessage(null);
    try {
      const response = await authenticatedFetch("/api/business/logo", { method: "DELETE" });
      const result = (await response.json()) as { error?: string; success?: boolean; warning?: string };
      if (!response.ok || !result.success) {
        throw new Error(result.error ?? "Could not remove the business logo.");
      }
      setLogoUrl(null);
      setSavedMessage(result.warning ?? "Logo removed. Existing proformas will no longer show it.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove the business logo.");
    } finally {
      setRemovingLogo(false);
    }
  }

  function clearSelectedLogo() {
    setLogoFile(null);
    if (logoInputRef.current) logoInputRef.current.value = "";
    clearLogoPreview();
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

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-border-subtle bg-surface">
            {(logoPreview || logoUrl) ? (
              <img src={logoPreview ?? logoUrl ?? ""} alt="Business logo preview" className="h-full w-full object-contain p-2" />
            ) : <span className="text-xs font-semibold text-muted">No logo</span>}
          </div>
          <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-semibold text-secondary" htmlFor="business-logo">
            Company logo
            <input
              ref={logoInputRef}
              id="business-logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={selectLogo}
              className={`${inputClass} cursor-pointer py-2 file:mr-3 file:rounded-md file:border-0 file:bg-hover file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary`}
            />
            <span className="text-xs font-normal text-muted">PNG, JPG, or WebP · maximum 2 MB. Select a file, then choose Upload logo.</span>
          </label>
        </div>
        {logoFile ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={uploadLogo} className="button-primary" disabled={!hasBusiness || loading || uploadingLogo || removingLogo}>
              {uploadingLogo ? "Uploading logo…" : "Upload logo"}
            </button>
            <button type="button" onClick={clearSelectedLogo} className="button-secondary" disabled={loading || uploadingLogo || removingLogo}>
              Clear selected image
            </button>
          </div>
        ) : logoUrl ? (
          <div className="mt-4">
            <button type="button" onClick={removeLogo} className="button-secondary" disabled={loading || removingLogo}>
              {removingLogo ? "Removing logo…" : "Remove logo"}
            </button>
            <p className="mt-2 text-xs leading-5 text-muted">
              Removing it also removes it from existing proforma previews and printouts. Saved proformas remain intact.
            </p>
          </div>
        ) : null}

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
              Plot, location and postal address
            </label>
            <textarea
              id="address"
              required
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={"Plot 12, Kampala Road, Kampala\nP.O. Box 12345, Kampala"}
              className={`${inputClass} !py-3`}
            />
            <p className="mt-1 text-xs text-muted">Add the plot and location on the first line and the P.O. Box on the next. These appear in the proforma header.</p>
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
          Printed on the PDF so clients can pay faster.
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
        <p role="alert" className="rounded-lg border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {savedMessage && (
        <p role="status" className="rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-success">
          {savedMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || uploadingLogo || removingLogo}
        className="button-primary w-full sm:w-auto"
      >
        {loading ? "Saving…" : initial ? "Save changes" : "Save profile"}
      </button>
    </form>
  );
}
