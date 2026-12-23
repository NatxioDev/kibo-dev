/**
 * IndexedDB del modo offline. `public/offline.html` abre la misma base con los
 * mismos nombres (lo cubre `offlineSnapshotStore.test.ts`): si cambian acá,
 * cambian allá. Nunca va a Cache Storage: los datos financieros no se cachean
 * como respuestas HTTP.
 */
export const OFFLINE_DB_NAME = "kibo-offline";
/** 2: se suma la cola de movimientos registrados sin conexión. */
export const OFFLINE_DB_VERSION = 2;
export const OFFLINE_SNAPSHOT_STORE = "snapshot";
export const OFFLINE_SNAPSHOT_KEY = "current";
/**
 * Comercios para el formulario (KIBO-64). Van en el mismo almacén que la copia
 * del inicio pero con su propia clave: esa copia se reescribe en cada apertura.
 */
export const OFFLINE_MERCHANTS_KEY = "merchants";
export const OFFLINE_OUTBOX_STORE = "outbox";

/** Crea lo que falte; sirve para subir desde cualquier versión anterior. */
export function upgradeOfflineDb(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(OFFLINE_SNAPSHOT_STORE)) {
    db.createObjectStore(OFFLINE_SNAPSHOT_STORE);
  }
  if (!db.objectStoreNames.contains(OFFLINE_OUTBOX_STORE)) {
    db.createObjectStore(OFFLINE_OUTBOX_STORE, { keyPath: "id" });
  }
}

export function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);

  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => upgradeOfflineDb(request.result);
    request.onsuccess = () => {
      const db = request.result;
      // Otra pestaña con una versión nueva pide la base: se suelta para no trabarla.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    // Modo privado estricto o cuota agotada: el modo offline queda apagado.
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

/**
 * Corre `work` en una transacción sobre `storeName` y resuelve con lo que
 * devuelva cuando la transacción termina. Sin IndexedDB devuelve `fallback`.
 */
export async function withOfflineStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => () => T,
  fallback: T,
): Promise<T> {
  const db = await openOfflineDb();
  if (!db) return fallback;

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const read = work(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(read());
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    // Una conexión abierta bloquearía el borrado al cerrar sesión.
    db.close();
  }
}

/** Devuelve lo que dio el pedido, una vez terminada la transacción. */
export function resultOf<T>(request: IDBRequest<T>): () => T {
  return () => request.result;
}
