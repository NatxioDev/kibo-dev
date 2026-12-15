import type { OfflineSnapshot } from "@/features/offline/offlineSnapshot";

/**
 * IndexedDB del modo offline. `public/offline.html` abre la misma base con los
 * mismos nombres (lo cubre `offlineSnapshotStore.test.ts`): si cambian acá,
 * cambian allá. Nunca va a Cache Storage: los datos financieros no se cachean
 * como respuestas HTTP.
 */
export const OFFLINE_DB_NAME = "kibo-offline";
export const OFFLINE_DB_VERSION = 1;
export const OFFLINE_SNAPSHOT_STORE = "snapshot";
export const OFFLINE_SNAPSHOT_KEY = "current";

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);

  return new Promise((resolve) => {
    const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OFFLINE_SNAPSHOT_STORE)) {
        db.createObjectStore(OFFLINE_SNAPSHOT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    // Modo privado estricto o cuota agotada: el modo offline queda apagado.
    request.onerror = () => resolve(null);
  });
}

/** Reemplaza la copia guardada: hay una sola por dispositivo, la del último usuario. */
export async function saveOfflineSnapshot(snapshot: OfflineSnapshot): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(OFFLINE_SNAPSHOT_STORE, "readwrite");
      transaction.objectStore(OFFLINE_SNAPSHOT_STORE).put(snapshot, OFFLINE_SNAPSHOT_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    // Una conexión abierta bloquearía el borrado al cerrar sesión.
    db.close();
  }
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
