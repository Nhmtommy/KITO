"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { siteUrl } from "@/lib/site-url";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError(""); setMessage("");
    const { error: resetError } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: siteUrl("/auth/callback?next=/reset-password").toString(),
    });
    if (resetError) setError(resetError.message);
    else setMessage("If an account exists for that email, a password reset link has been sent.");
    setLoading(false);
  }
  return <main className="grid min-h-screen place-items-center bg-background px-4 py-10 text-primary"><section className="surface-card w-full max-w-md p-6 sm:p-8"><h1 className="text-2xl font-bold">Reset password</h1><p className="mt-2 text-sm leading-6 text-secondary">We’ll email a secure reset link. Kito cannot show existing passwords.</p><form onSubmit={submit} className="mt-6 space-y-4"><label className="grid gap-1.5 text-sm font-semibold text-secondary">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="field-control" /></label>{error && <p role="alert" className="text-sm text-danger">{error}</p>}{message && <p role="status" className="text-sm text-secondary">{message}</p>}<button disabled={loading} className="button-primary w-full">{loading ? "Sending…" : "Send reset link"}</button></form><Link href="/login" className="mt-5 block text-center text-sm font-semibold text-cyan">Back to sign in</Link></section></main>;
}
