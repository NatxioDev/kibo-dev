"use client";

import { useEffect } from "react";
import { clearOfflineSnapshot } from "@/features/offline/offlineSnapshotStore";

/**
 * En el login no hay sesión: si quedó una copia del inicio (la sesión venció o
 * se cerró en otro lado), se borra para que nadie la vea sin conexión. Los
 * movimientos sin subir se quedan: son de su dueño y se suben cuando vuelva a
 * entrar (el servidor rechaza los de otra cuenta).
 */
export function OfflineDataCleaner() {
  useEffect(() => {
    void clearOfflineSnapshot();
  }, []);

  return null;
}
