import {
  OFFLINE_MERCHANTS_KEY,
  OFFLINE_SNAPSHOT_STORE,
  resultOf,
  withOfflineStore,
} from "@/features/offline/offlineDb";
import { readOfflineSnapshot } from "@/features/offline/offlineSnapshotStore";
import { listMerchantSuggestionsAction } from "@/features/merchants/actions/listMerchantSuggestions.action";
import {
  type MerchantCache,
  readableMerchantCache,
  toMerchantCache,
} from "@/features/merchants/domain/merchantCache";

async function readRawMerchantCache(): Promise<unknown> {
  return withOfflineStore<unknown>(
    OFFLINE_SNAPSHOT_STORE,
    "readonly",
    (store) => resultOf(store.get(OFFLINE_MERCHANTS_KEY)),
    null,
  ).catch(() => null);
}

async function saveMerchantCache(cache: MerchantCache): Promise<void> {
  await withOfflineStore(
    OFFLINE_SNAPSHOT_STORE,
    "readwrite",
    (store) => {
      store.put(cache, OFFLINE_MERCHANTS_KEY);
      return () => undefined;
    },
    undefined,
  ).catch(() => {});
}

/**
 * Lista guardada en el teléfono. La copia del inicio dice quién usó la app por
 * última vez: si es otra cuenta, la lista no se usa.
 */
export async function readMerchantCache(): Promise<MerchantCache | null> {
  const [raw, snapshot] = await Promise.all([readRawMerchantCache(), readOfflineSnapshot()]);
  return readableMerchantCache(raw, snapshot?.userId ?? null);
}

/**
 * Pide la lista al servidor y la guarda. Sin conexión o con error deja la que
 * había. No frena a quien la llama: se usa en segundo plano.
 */
export async function refreshMerchantCache(): Promise<MerchantCache | null> {
  try {
    const result = await listMerchantSuggestionsAction("EXPENSE");
    if (!result.success) return null;
    const cache = toMerchantCache(result.data);
    await saveMerchantCache(cache);
    return cache;
  } catch {
    return null;
  }
}

/** En el login no hay sesión: la lista del teléfono se borra con la copia del inicio. */
export async function clearMerchantCache(): Promise<void> {
  await withOfflineStore(
    OFFLINE_SNAPSHOT_STORE,
    "readwrite",
    (store) => {
      store.delete(OFFLINE_MERCHANTS_KEY);
      return () => undefined;
    },
    undefined,
  ).catch(() => {});
}
