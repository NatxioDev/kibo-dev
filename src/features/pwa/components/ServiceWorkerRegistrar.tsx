"use client";

import { useEffect } from "react";
import { SerwistProvider } from "@serwist/turbopack/react";
import { showToast } from "@/components/ui/Toast";
import { watchServiceWorkerUpdates } from "@/features/pwa/serviceWorkerUpdates";

const enabled = process.env.NODE_ENV === "production";

function showUpdateToast() {
  showToast(
    "Hay una versión nueva de Kibo",
    { label: "Actualizar", onClick: () => window.location.reload() },
    // Fijo: si se cierra solo, la pestaña puede seguir días con la versión vieja.
    { durationMs: null },
  );
}

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!enabled || !("serviceWorker" in navigator)) return;
    return watchServiceWorkerUpdates({
      serviceWorker: navigator.serviceWorker,
      document,
      onUpdateReady: showUpdateToast,
    });
  }, []);

  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      disable={!enabled}
      // Runtime-caching visited pages would store authenticated HTML.
      cacheOnNavigation={false}
      reloadOnOnline={false}
    />
  );
}
