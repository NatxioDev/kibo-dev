import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { ResendSignupEmailButton } from "@/features/auth/components/ResendSignupEmailButton";
import { normalizeEmail, validateEmail } from "@/features/auth/domain/credentials";
import { safeInternalPath } from "@/features/auth/domain/safeRedirect";
import { WelcomeScene } from "@/features/welcome/components/WelcomeScene";

export default async function CheckEmailPage({
  searchParams,
}: PageProps<"/login/check-email">) {
  const { email: rawEmail, next } = await searchParams;
  const candidate = typeof rawEmail === "string" ? normalizeEmail(rawEmail) : "";
  const email = candidate && !validateEmail(candidate) ? candidate : null;
  const nextPath = safeInternalPath(typeof next === "string" ? next : null);

  return (
    <WelcomeScene>
      <Card className="glass-lens flex flex-col gap-4 px-6 py-6">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            Revisa tu mail
          </h1>
          <p className="text-sm text-pretty text-muted-foreground">
            {email ? (
              <>
                Te enviamos un enlace a{" "}
                <span className="font-semibold break-all text-foreground">{email}</span>{" "}
                para confirmar tu cuenta.
              </>
            ) : (
              "Te enviamos un enlace para confirmar tu cuenta."
            )}{" "}
            Tócalo y vuelves a Kibo con la sesión abierta. Si no lo ves en unos
            minutos, mira en spam.
          </p>
        </div>
        {email ? <ResendSignupEmailButton email={email} next={nextPath} /> : null}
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
