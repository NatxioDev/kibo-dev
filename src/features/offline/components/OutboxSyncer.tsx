"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { showToast } from "@/components/ui/Toast";
import {
  OUTBOX_FLUSHED_MESSAGE,
  flushOutbox,
  notifyOutboxChanged,
} from "@/features/offline/outbox";

function uploadedMessage(count: number): string {
  return count === 1
    ? "Se subió el movimiento que guardaste sin conexión"
    : `Se subieron los ${count} movimientos que guardaste sin conexión`;
}

/**
 * Sube la cola offline al abrir Kibo, al volver la señal y al volver a la
 * pestaña. También escucha al service worker, que la sube con Kibo cerrado.
 */
export function OutboxSyncer() {
  const router = useRouter();

  useEffect(() => {
    function report(uploaded: number) {
      notifyOutboxChanged();
      if (uploaded === 0) return;
      showToast(uploadedMessage(uploaded));
      router.refresh();
    }

    async function sync() {
      if (!navigator.onLine) return;
      const result = await flushOutbox();
      report(result.uploaded);
    }

    function onVisible() {
      if (document.visibilityState === "visible") void sync();
    }

    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: unknown; uploaded?: unknown } | null;
      if (data?.type !== OUTBOX_FLUSHED_MESSAGE) return;
      report(typeof data.uploaded === "number" ? data.uploaded : 0);
    }

    void sync();
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [router]);

  return null;
}
