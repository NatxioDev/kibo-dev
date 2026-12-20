import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/motion/Reveal";
import { Card } from "@/components/ui/Card";
import { NewPasswordForm } from "@/features/auth/components/NewPasswordForm";
import { WelcomeScene } from "@/features/welcome/components/WelcomeScene";
import { createClient } from "@/lib/supabase/server";

/**
 * Crear o cambiar la contraseña. Llega por dos caminos:
 * - el enlace de "Olvidé mi contraseña", que ya abrió sesión en /auth/confirm;
 * - Ajustes > Seguridad (`?from=settings`), para quien entra con Google o
 *   Passkey y quiere sumar una contraseña.
 * El proxy no protege /auth/*, así que la sesión se revisa acá.
 */
export default async function NewPasswordPage({
  searchParams,
}: PageProps<"/auth/new-password">) {
  const { from } = await searchParams;
  const fromSettings = from === "settings";

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    redirect(fromSettings ? "/login" : "/login/forgot?error=expired");
  }

  const hasPassword = (data.user.identities ?? []).some(
    (identity) => identity.provider === "email",
  );

  if (fromSettings) {
    return (
      <PageShell>
        <Reveal>
          <PageHeader
            back={{ href: "/settings/security", label: "Seguridad" }}
            title={hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
            description={`Con ella puedes entrar a Kibo con tu mail${
              data.user.email ? ` (${data.user.email})` : ""
            }.`}
          />
        </Reveal>
        <Reveal>
          <Card className="px-5 py-6">
            <NewPasswordForm doneHref="/settings/security" doneLabel="Volver a Seguridad" />
          </Card>
        </Reveal>
      </PageShell>
    );
  }

  return (
    <WelcomeScene>
      <Card className="glass-lens flex flex-col gap-4 px-6 py-6">
        <h1 className="text-center font-display text-2xl font-extrabold tracking-tight text-foreground">
          Crea tu contraseña nueva
        </h1>
        <NewPasswordForm doneHref="/" doneLabel="Ir a Kibo" />
      </Card>
    </WelcomeScene>
  );
}
