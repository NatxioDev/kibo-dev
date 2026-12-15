/** Cada cuánto, como mínimo, se le pregunta al navegador si hay un Service Worker nuevo. */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

type UpdateWatcherDeps = {
  serviceWorker: Pick<
    ServiceWorkerContainer,
    "controller" | "addEventListener" | "removeEventListener" | "getRegistration"
  >;
  document: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
  /** Se llama cuando un Service Worker nuevo tomó el control y la pestaña sigue con el código viejo. */
  onUpdateReady: () => void;
  now?: () => number;
};

/**
 * El SW usa `skipWaiting` + `clientsClaim`, así que una versión nueva toma el control sola, pero la
 * pestaña abierta sigue corriendo el JavaScript anterior hasta recargar. Esto detecta ese cambio
 * (ignorando el primer `controllerchange`, que es la instalación inicial) y, como una PWA puede
 * quedar abierta días sin navegar, pide una revisión de versión cada vez que la app vuelve a primer plano.
 */
export function watchServiceWorkerUpdates({
  serviceWorker,
  document,
  onUpdateReady,
  now = Date.now,
}: UpdateWatcherDeps): () => void {
  let controlled = Boolean(serviceWorker.controller);
  let updateReady = false;
  let lastCheck = now();

  const handleControllerChange = () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    updateReady = true;
    onUpdateReady();
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState !== "visible") return;

    if (updateReady) {
      // El aviso pudo haber sido reemplazado por otro toast mientras la app estaba en segundo plano.
      onUpdateReady();
      return;
    }

    if (now() - lastCheck < UPDATE_CHECK_INTERVAL_MS) return;
    lastCheck = now();
    void serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {
        // Sin red o el navegador rechazó la revisión: se reintenta en la próxima vuelta.
      });
  };

  serviceWorker.addEventListener("controllerchange", handleControllerChange);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
}
