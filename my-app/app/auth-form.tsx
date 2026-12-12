"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { siteUrl } from "@/lib/site-url";

export default function AuthForm({ mode, next, initialError }: { mode: "login" | "signup"; next?: string; initialError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function destination() {
    const requested = next;
    if (!requested?.startsWith("/") || requested.startsWith("//") || requested.includes("\\")) return "/dashboard";
    try {
      const destinationUrl = new URL(requested, window.location.origin);
      return destinationUrl.origin === window.location.origin ? `${destinationUrl.pathname}${destinationUrl.search}${destinationUrl.hash}` : "/dashboard";
    } catch { return "/dashboard"; }
  }

  const switchPath = mode === "login" ? "/signup" : "/login";
  const switchHref = next ? `${switchPath}?next=${encodeURIComponent(next)}` : switchPath;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        router.replace(destination());
        router.refresh();
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: siteUrl(`/auth/callback?next=${encodeURIComponent(destination() === "/dashboard" ? "/settings" : destination())}`).toString() },
        });
        if (authError) throw authError;
        if (data.session) {
          router.replace(destination() === "/dashboard" ? "/settings" : destination());
          router.refresh();
        } else {
          setMessage("Check your email to confirm your account, then sign in to create or join a company.");
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 text-primary">
      <section className="surface-card w-full max-w-md p-6 sm:p-8">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">Kito workspace</p>
        <h1 className="mt-2 text-2xl font-bold">{mode === "login" ? "Sign in" : "Create your account"}</h1>
        <p className="mt-2 text-sm leading-6 text-secondary">{mode === "login" ? "Sign in to access your company workspace." : "Create an account to set up a company or accept a team invitation."}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="grid gap-1.5 text-sm font-semibold text-secondary">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="field-control" /></label>
          <label className="grid gap-1.5 text-sm font-semibold text-secondary">Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="field-control" /></label>
          {error && <p role="alert" className="rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
          {message && <p role="status" className="rounded-lg border border-success/20 bg-success/10 p-3 text-sm text-secondary">{message}</p>}
          <button type="submit" disabled={loading} className="button-primary w-full disabled:opacity-60">{loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>
        {mode === "login" && <Link href="/forgot-password" className="mt-4 block text-center text-sm font-semibold text-cyan hover:underline">Forgot password?</Link>}
        <p className="mt-6 text-center text-sm text-secondary">{mode === "login" ? "New to Kito?" : "Already have an account?"} <Link href={switchHref} className="font-semibold text-cyan hover:underline">{mode === "login" ? "Create account" : "Sign in"}</Link></p>
      </section>
    </main>
  );
}
