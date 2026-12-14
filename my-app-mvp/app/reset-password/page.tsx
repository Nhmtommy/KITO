"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError("");
    const { error: updateError } = await createClient().auth.updateUser({ password });
    if (updateError) { setError(updateError.message); setLoading(false); return; }
    router.replace("/dashboard"); router.refresh();
  }
  return <main className="grid min-h-screen place-items-center bg-background px-4 py-10 text-primary"><section className="surface-card w-full max-w-md p-6 sm:p-8"><h1 className="text-2xl font-bold">Choose a new password</h1><form onSubmit={submit} className="mt-6 space-y-4"><label className="grid gap-1.5 text-sm font-semibold text-secondary">New password<input type="password" minLength={8} autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="field-control" /></label>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<button disabled={loading} className="button-primary w-full">{loading ? "Updating…" : "Update password"}</button></form></section></main>;
}
