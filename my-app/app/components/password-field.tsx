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
      <button type="button" aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible((current) => !current)} className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">{visible ? "Hide" : "Show"}</button>
    </div>
  </div>;
}
