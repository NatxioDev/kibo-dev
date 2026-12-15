"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const getOnline = () => navigator.onLine;
// En el servidor no se sabe: se asume conectado para no mostrar el aviso de más.
const getServerOnline = () => true;

/** Aviso fijo mientras el dispositivo no tiene conexión. */
export function ConnectionStatusBanner() {
  const online = useSyncExternalStore(subscribe, getOnline, getServerOnline);

  if (online) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top))] z-50 flex justify-center px-4"
    >
      <p className="rounded-full bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground shadow-lg">
        Sin conexión. Lo que ves puede estar desactualizado.
      </p>
    </div>
  );
}
