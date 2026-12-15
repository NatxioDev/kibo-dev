import type { TransactionFormValues } from "@/features/transactions/domain/models";
import {
  OFFLINE_OUTBOX_STORE,
  resultOf,
  withOfflineStore,
} from "@/features/offline/offlineDb";

/**
 * Cola de movimientos registrados sin conexión. La usan la app, el service
 * worker y `public/offline.html` (que arma los mismos objetos a mano: si cambia
 * la forma, cambia allá también).
 */
export type OutboxItem = {
  /** uuid generado en el dispositivo; es el id de la transacción en el servidor. */
  id: string;
  /** Dueño del gasto: nunca se sube con otra sesión. */
  userId: string;
  createdAt: string;
  values: TransactionFormValues;
  /** Lo que se muestra mientras espera, ya resuelto (categoría, comercio). */
  display: { icon: string; title: string };
  status: "pending" | "failed";
  error: string | null;
  attempts: number;
};

export const OUTBOX_SYNC_TAG = "kibo-outbox";
export const OUTBOX_ENDPOINT = "/api/transactions/offline";
/** Avisa a la pantalla que la cola cambió (mismo documento). */
export const OUTBOX_CHANGED_EVENT = "kibo-outbox-changed";
/** Mensaje del service worker a las pestañas tras subir la cola. */
export const OUTBOX_FLUSHED_MESSAGE = "kibo-outbox-flushed";
/** Errores del servidor seguidos antes de dejar el movimiento para que el usuario decida. */
export const OUTBOX_MAX_ATTEMPTS = 5;

const GENERIC_ERROR = "No se pudo subir. Puedes reintentar o descartarlo.";

export function listOutbox(): Promise<OutboxItem[]> {
  return withOfflineStore<OutboxItem[]>(
    OFFLINE_OUTBOX_STORE,
    "readonly",
    (store) => resultOf(store.getAll() as IDBRequest<OutboxItem[]>),
    [],
  )
    .then((items) =>
      [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    )
    .catch(() => []);
}

/** Guarda en la cola. Devuelve `false` si el dispositivo no puede guardar. */
export function addToOutbox(item: OutboxItem): Promise<boolean> {
  return withOfflineStore(
    OFFLINE_OUTBOX_STORE,
    "readwrite",
    (store) => {
      store.put(item);
      return () => true;
    },
    false,
  ).catch(() => false);
}

/**
 * Saca un movimiento de la cola. Devuelve `true` solo si estaba: si la pestaña
 * y el service worker suben el mismo a la vez, uno solo lo cuenta.
 */
export function removeFromOutbox(id: string): Promise<boolean> {
  return withOfflineStore(
    OFFLINE_OUTBOX_STORE,
    "readwrite",
    (store) => {
      const existing = store.getKey(id);
      existing.onsuccess = () => {
        if (existing.result !== undefined) store.delete(id);
      };
      return () => existing.result !== undefined;
    },
    false,
  ).catch(() => false);
}

export function updateOutboxItem(item: OutboxItem): Promise<void> {
  return withOfflineStore(
    OFFLINE_OUTBOX_STORE,
    "readwrite",
    (store) => {
      store.put(item);
      return () => undefined;
    },
    undefined,
  ).catch(() => {});
}

/** Vuelve a poner en espera un movimiento que había fallado. */
export async function retryOutboxItem(item: OutboxItem): Promise<void> {
  await updateOutboxItem({ ...item, status: "pending", error: null, attempts: 0 });
}

export type OutboxStore = {
  list: () => Promise<OutboxItem[]>;
  remove: (id: string) => Promise<boolean>;
  update: (item: OutboxItem) => Promise<void>;
};

export type FlushResult = {
  /** Subidos por este llamado. */
  uploaded: number;
  /** Quedaron marcados con error en este llamado. */
  failed: number;
  /** Por qué se cortó antes de terminar, si se cortó. */
  stoppedBy: "offline" | "session" | "server" | null;
};

const defaultStore: OutboxStore = {
  list: listOutbox,
  remove: removeFromOutbox,
  update: updateOutboxItem,
};

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === "string" && body.error ? body.error : GENERIC_ERROR;
  } catch {
    return GENERIC_ERROR;
  }
}

/**
 * Sube lo que está en espera, de a uno y en orden. El servidor no duplica un
 * id que ya guardó, así que reintentar es seguro.
 */
export async function flushOutboxWith(
  store: OutboxStore,
  fetchImpl: typeof fetch,
): Promise<FlushResult> {
  const result: FlushResult = { uploaded: 0, failed: 0, stoppedBy: null };
  const items = (await store.list()).filter((item) => item.status === "pending");

  for (const item of items) {
    let response: Response;
    try {
      response = await fetchImpl(OUTBOX_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, userId: item.userId, values: item.values }),
        credentials: "same-origin",
        // Sin sesión el proxy redirige al login: eso no es un guardado.
        redirect: "manual",
        cache: "no-store",
      });
    } catch {
      result.stoppedBy = "offline";
      return result;
    }

    if (response.type === "opaqueredirect" || response.status === 401) {
      result.stoppedBy = "session";
      return result;
    }

    if (response.ok) {
      if (await store.remove(item.id)) result.uploaded += 1;
      continue;
    }

    // Es de otra cuenta: espera a que esa persona vuelva a entrar.
    if (response.status === 409) continue;

    if (response.status === 400 || response.status === 422) {
      await store.update({ ...item, status: "failed", error: await readError(response) });
      result.failed += 1;
      continue;
    }

    const attempts = item.attempts + 1;
    if (attempts >= OUTBOX_MAX_ATTEMPTS) {
      await store.update({ ...item, attempts, status: "failed", error: GENERIC_ERROR });
      result.failed += 1;
    } else {
      await store.update({ ...item, attempts });
    }
    result.stoppedBy = "server";
    return result;
  }

  return result;
}

let running: Promise<FlushResult> | null = null;

/** Un solo envío a la vez por contexto (pestaña o service worker). */
export function flushOutbox(): Promise<FlushResult> {
  if (!running) {
    running = flushOutboxWith(defaultStore, fetch.bind(globalThis)).finally(() => {
      running = null;
    });
  }
  return running;
}

/** Pide al navegador que suba la cola cuando vuelva la red, aunque Kibo esté cerrado. */
export async function requestOutboxSync(): Promise<void> {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const registration = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    await registration.sync?.register(OUTBOX_SYNC_TAG);
  } catch {
    // Safari y Firefox no tienen Background Sync: se sube al abrir Kibo.
  }
}

export function notifyOutboxChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OUTBOX_CHANGED_EVENT));
}
