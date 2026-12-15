"use client";

import { useEffect } from "react";
import { clearOfflineData } from "@/features/offline/offlineSnapshotStore";

/**
 * En el login no hay sesión: si quedó una copia del inicio (la sesión venció o
 * se cerró en otro lado), se borra para que nadie la vea sin conexión.
 */
export function OfflineDataCleaner() {
  useEffect(() => {
    void clearOfflineData();
  }, []);

  return null;
}
