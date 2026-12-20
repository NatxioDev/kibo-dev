import { PageHeader } from "@/components/PageHeader";
import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/motion/Reveal";
import { ListGroup, ListRow } from "@/components/ui/ListGroup";
import { PasskeyList } from "@/features/auth/components/PasskeyList";
import { createClient } from "@/lib/supabase/server";

export default async function SecuritySettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const hasPassword = (data.user?.identities ?? []).some(
    (identity) => identity.provider === "email",
  );

  return (
    <PageShell>
      <Reveal>
        <PageHeader
          back={{ href: "/settings", label: "Ajustes" }}
          title="Seguridad"
          description="Elige cómo entrar a Kibo: con Passkeys, con tu mail y una contraseña, o con Google."
        />
      </Reveal>
      <Reveal>
        <PasskeyList />
      </Reveal>
      <Reveal>
        <ListGroup title="Contraseña">
          <ListRow
            icon="🔑"
            title={hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
            subtitle={
              hasPassword
                ? "Ya puedes entrar con tu mail y contraseña"
                : "Para entrar también con tu mail"
            }
            href="/auth/new-password?from=settings"
          />
        </ListGroup>
      </Reveal>
    </PageShell>
  );
}
