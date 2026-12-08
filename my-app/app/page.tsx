import { redirect } from "next/navigation";
import { isLocalWorkspaceEnabled } from "@/lib/supabase/server";

export const instant = false;

export default function HomePage() {
  if (isLocalWorkspaceEnabled()) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16 text-zinc-900 dark:text-zinc-50">
      <p className="text-sm font-semibold text-emerald-700">Kito · Uganda Proforma</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Local functionality workspace</h1>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        Login has been removed while the proforma workflow is being tested. Start the Next.js development server with
        <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">KITO_NO_AUTH_MODE=true</code>
        and the Supabase project URL and server key in <code>.env.local</code>.
      </p>
    </main>
  );
}
