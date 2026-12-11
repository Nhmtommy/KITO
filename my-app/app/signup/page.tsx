import AuthForm from "@/app/auth-form";

export const instant = false;

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  return <AuthForm mode="signup" next={typeof params.next === "string" ? params.next : undefined} />;
}
