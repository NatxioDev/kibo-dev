import type { OfflineSnapshot } from "@/features/offline/offlineSnapshot";
import {
  OFFLINE_DB_NAME,
  OFFLINE_SNAPSHOT_KEY,
  OFFLINE_SNAPSHOT_STORE,
  resultOf,
  withOfflineStore,
} from "@/features/offline/offlineDb";

/** Reemplaza la copia guardada: hay una sola por dispositivo, la del último usuario. */
export async function saveOfflineSnapshot(snapshot: OfflineSnapshot): Promise<void> {
  await withOfflineStore(
    OFFLINE_SNAPSHOT_STORE,
    "readwrite",
    (store) => {
      store.put(snapshot, OFFLINE_SNAPSHOT_KEY);
      return () => undefined;
    },
    undefined,
  );
}

export function readOfflineSnapshot(): Promise<OfflineSnapshot | null> {
  return withOfflineStore<OfflineSnapshot | null>(
    OFFLINE_SNAPSHOT_STORE,
    "readonly",
    (store) => {
      const read = resultOf(store.get(OFFLINE_SNAPSHOT_KEY));
      return () => (read() as OfflineSnapshot | undefined) ?? null;
    },
    null,
  ).catch(() => null);
}

/**
 * Borra solo la copia del inicio. La cola de movimientos sin subir se queda:
 * si la sesión venció sin conexión, al volver a entrar se suben.
 */
export async function clearOfflineSnapshot(): Promise<void> {
  await withOfflineStore(
    OFFLINE_SNAPSHOT_STORE,
    "readwrite",
    (store) => {
      store.delete(OFFLINE_SNAPSHOT_KEY);
      return () => undefined;
    },
    undefined,
  ).catch(() => {});
}

/** Borra todo lo guardado para el modo offline en este dispositivo. */
export function clearOfflineData(): Promise<void> {
  if (typeof indexedDB === "undefined") return Promise.resolve();

  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(OFFLINE_DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    // Otra pestaña con la base abierta: el borrado queda pendiente y se aplica
    // cuando la suelte. No hace falta esperarla para salir.
    request.onblocked = () => resolve();
  });
}
