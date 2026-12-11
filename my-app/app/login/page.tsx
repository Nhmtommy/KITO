import AuthForm from "@/app/auth-form";

export const instant = false;

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
