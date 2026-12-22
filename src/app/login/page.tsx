import { headers } from "next/headers";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { detectInAppBrowser } from "@/features/auth/domain/inAppBrowser";
import { safeInternalPath } from "@/features/auth/domain/safeRedirect";
import { EmailSignIn } from "@/features/auth/components/EmailSignIn";
import { GoogleSignInButton } from "@/features/auth/components/GoogleSignInButton";
import { InAppBrowserNotice } from "@/features/auth/components/InAppBrowserNotice";
import { PasskeySignInButton } from "@/features/auth/components/PasskeySignInButton";
import { OfflineDataCleaner } from "@/features/offline/components/OfflineDataCleaner";
import { WelcomeScene } from "@/features/welcome/components/WelcomeScene";

const ERROR_MESSAGES: Record<string, string> = {
  oauth: "No pudimos iniciar sesión con Google. Inténtalo de nuevo.",
};

/** Errores que vuelven desde /auth/confirm, el enlace de los mails. */
const EMAIL_ERROR_MESSAGES: Record<string, string> = {
  link: "No pudimos abrir tu sesión con ese enlace. Si ya confirmaste tu mail, entra con tu contraseña. Si no, intenta entrar y te ofrecemos un enlace nuevo.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  const errorKey = typeof error === "string" ? error : null;
  const initialError = errorKey ? (ERROR_MESSAGES[errorKey] ?? null) : null;
  const emailError = errorKey ? (EMAIL_ERROR_MESSAGES[errorKey] ?? null) : null;
  const nextPath = safeInternalPath(typeof next === "string" ? next : null);
  // Google y las passkeys no funcionan en el navegador de Instagram y apps
  // parecidas; ahí pedimos abrir Kibo en Safari o Chrome.
  const inAppBrowser = detectInAppBrowser((await headers()).get("user-agent"));

  return (
    <WelcomeScene
      initialMascotMood={initialError || emailError ? "mareado" : undefined}
      footer={
        <p className="text-center text-xs text-muted-foreground">
          Al continuar aceptas los{" "}
          <Link href="/terms" className="underline hover:text-foreground">
            términos
          </Link>{" "}
          y la{" "}
          <Link href="/privacy" className="underline hover:text-foreground">
            política de privacidad
          </Link>
          .
        </p>
      }
    >
      <OfflineDataCleaner />
      <Card className="glass-lens flex flex-col gap-3 px-6 py-6">
        {inAppBrowser ? (
          <InAppBrowserNotice browser={inAppBrowser} />
        ) : (
          <GoogleSignInButton initialError={initialError} next={nextPath} />
        )}
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" aria-hidden />
          o
          <span className="h-px flex-1 bg-border" aria-hidden />
        </div>
        {inAppBrowser ? null : <PasskeySignInButton next={nextPath} />}
        <EmailSignIn next={nextPath} initialError={emailError} />
      </Card>
    </WelcomeScene>
  );
}
