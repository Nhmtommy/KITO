import AuthForm from "@/app/auth-form";

export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  return <AuthForm
    mode="login"
    next={typeof params.next === "string" ? params.next : undefined}
    initialError={typeof params.error === "string" ? params.error : undefined}
  />;
}
