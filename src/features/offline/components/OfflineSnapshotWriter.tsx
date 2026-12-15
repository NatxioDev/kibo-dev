"use client";

import { useEffect } from "react";
import type { OfflineSnapshot } from "@/features/offline/offlineSnapshot";
import { saveOfflineSnapshot } from "@/features/offline/offlineSnapshotStore";

/** Guarda en el dispositivo la copia del inicio que se muestra sin conexión. */
export function OfflineSnapshotWriter({ snapshot }: { snapshot: OfflineSnapshot }) {
  useEffect(() => {
    saveOfflineSnapshot(snapshot).catch(() => {
      // Sin espacio o sin IndexedDB: el inicio sigue funcionando, solo no hay copia.
    });
  }, [snapshot]);

  return null;
}
