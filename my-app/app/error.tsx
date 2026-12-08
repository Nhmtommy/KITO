"use client";

export default function AppError({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16 text-primary">
      <section className="surface-card w-full max-w-lg p-7">
        <p className="text-sm font-semibold text-accent">Kito · Uganda Proforma</p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">Could not load your workspace</h1>
        <p className="mt-3 text-sm leading-6 text-secondary">
          Kito could not reach Supabase. Check the Supabase URL, service role key, and internet connection in
          <code className="mx-1 rounded bg-surface px-1.5 py-0.5 font-mono text-xs">.env.local</code>.
          Confirm the required database migrations in the README are installed, then try again.
        </p>
        <button
          type="button"
          onClick={retry}
          className="button-primary mt-6"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
