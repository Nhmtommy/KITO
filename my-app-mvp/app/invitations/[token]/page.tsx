import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AcceptInvitation from "./accept-invitation";

export default async function InvitationPage({ params }: PageProps<"/invitations/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  if (!/^[a-f0-9]{64}$/i.test(token)) redirect("/dashboard");
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/login?next=${encodeURIComponent(`/invitations/${token}`)}`);
  const user = auth.user;
  return <main className="grid min-h-screen place-items-center bg-background px-4 text-primary"><section className="surface-card w-full max-w-lg p-7 sm:p-9"><p className="text-xs font-bold uppercase tracking-[.18em] text-accent">Kito team invitation</p><h1 className="mt-3 text-2xl font-bold">Join a company workspace</h1><p className="mt-3 text-sm leading-6 text-secondary">Signed in as <strong>{user.email}</strong>. Continue to accept this one-use invitation. It expires after seven days.</p><AcceptInvitation token={token} /><form action="/api/auth/logout" method="post" className="mt-4"><input type="hidden" name="next" value={`/invitations/${token}`} /><button type="submit" className="text-sm font-semibold text-cyan hover:underline">Sign out and use a different account</button></form></section></main>;
}
