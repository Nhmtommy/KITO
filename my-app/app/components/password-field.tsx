"use client";

import { useId, useState } from "react";

export default function PasswordField({ label, value, onChange, autoComplete }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div className="grid gap-1.5 text-sm font-semibold text-secondary">
    <label htmlFor={id}>{label}</label>
    <div className="relative">
      <input id={id} type={visible ? "text" : "password"} autoComplete={autoComplete} minLength={8} required value={value} onChange={(event) => onChange(event.target.value)} className="field-control !pr-16" />
      <button type="button" aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible((current) => !current)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-secondary hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="m3 3 18 18" />}
        </svg>
      </button>
    </div>
  </div>;
}
