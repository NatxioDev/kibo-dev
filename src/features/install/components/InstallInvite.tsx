"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useInstallState } from "@/features/install/hooks/useInstallState";
import {
  dismissInstallInvite,
  getInstallInviteDismissed,
  subscribeInstallInvite,
} from "@/features/install/installInviteStore";
import { promptInstall } from "@/features/install/installPromptStore";

/**
 * Invitación a instalar Kibo en el inicio, solo en celulares que la usan desde el navegador.
 * En Android con el prompt nativo disponible instala en un toque; en iOS lleva a la guía.
 */
export function InstallInvite() {
  const { platform, inAppBrowser, standalone, canPrompt } = useInstallState();
  // En el servidor se asume cerrada para no mostrarla y esconderla al hidratar.
  const dismissed = useSyncExternalStore(
    subscribeInstallInvite,
    getInstallInviteDismissed,
    () => true,
  );
  const [installed, setInstalled] = useState(false);

  const isMobile = platform === "ios" || platform === "android";
  if (!isMobile || standalone || dismissed || installed) return null;

  const oneTap = platform === "android" && canPrompt && !inAppBrowser;

  async function handleInstall() {
    const outcome = await promptInstall();
    if (outcome === "accepted") setInstalled(true);
  }

  return (
    <Card as="section" className="flex flex-col gap-4 px-5 py-5" aria-labelledby="install-invite-title">
      <div>
        <h2
          id="install-invite-title"
          className="font-display text-xl font-bold tracking-[-0.03em] text-foreground"
        >
          Instala Kibo en tu celular
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          {platform === "ios"
            ? "Ábrela desde tu pantalla de inicio, a pantalla completa. En iPhone, los avisos de pagos solo llegan con Kibo instalada."
            : "Ábrela desde tu pantalla de inicio, a pantalla completa y sin la barra del navegador."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {oneTap ? (
          <Button onClick={handleInstall}>Instalar</Button>
        ) : (
          <Button href="/settings/install">Ver cómo</Button>
        )}
        <Button variant="ghost" onClick={dismissInstallInvite}>
          Ahora no
        </Button>
      </div>
    </Card>
  );
}
