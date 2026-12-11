import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ClaimCompanyForm from "./claim-company-form";

export default async function ClaimCompanyPage({ searchParams }: PageProps<"/claim-company">) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const initialBusinessId = typeof params.businessId === "string" ? params.businessId : "";
  return <main className="grid min-h-screen place-items-center bg-background px-4 text-primary"><section className="surface-card w-full max-w-lg p-7 sm:p-9"><p className="text-xs font-bold uppercase tracking-[.18em] text-accent">Existing company</p><h1 className="mt-3 text-2xl font-bold">Link your existing company</h1><p className="mt-3 text-sm leading-6 text-secondary">Your verified Kito email must match the email authorized for this company.</p><ClaimCompanyForm initialBusinessId={initialBusinessId} /></section></main>;
}
