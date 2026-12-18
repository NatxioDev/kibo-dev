import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";
import { WelcomeScene } from "@/features/welcome/components/WelcomeScene";

const ERROR_MESSAGES: Record<string, string> = {
  expired: "Ese enlace expiró o ya se usó. Pide uno nuevo.",
};

export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<"/login/forgot">) {
  const { error } = await searchParams;
  const initialError =
    typeof error === "string" ? (ERROR_MESSAGES[error] ?? null) : null;

  return (
    <WelcomeScene initialMascotMood={initialError ? "mareado" : undefined}>
      <Card className="glass-lens flex flex-col gap-4 px-6 py-6">
        <h1 className="text-center font-display text-2xl font-extrabold tracking-tight text-foreground">
          Recuperar contraseña
        </h1>
        <ForgotPasswordForm initialError={initialError} />
        <Link
          href="/login"
          className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Volver al inicio de sesión
        </Link>
      </Card>
    </WelcomeScene>
  );
}
