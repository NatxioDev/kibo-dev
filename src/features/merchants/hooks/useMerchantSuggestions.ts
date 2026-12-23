"use client";

import { useEffect, useState } from "react";
import type { MerchantOption } from "@/features/merchants/domain/models";
import {
  readMerchantCache,
  refreshMerchantCache,
} from "@/features/merchants/merchantCacheStore";

export type MerchantSuggestionLists = {
  frequent: MerchantOption[];
  known: MerchantOption[];
};

const EMPTY: MerchantSuggestionLists = { frequent: [], known: [] };

/**
 * Comercios del formulario. Lee la lista guardada en el teléfono; si no hay,
 * la pide una sola vez al servidor. Sin lista ni respuesta, el campo queda
 * como siempre (sin chips ni sugerencias).
 */
export function useMerchantSuggestions(enabled: boolean): MerchantSuggestionLists {
  const [lists, setLists] = useState<MerchantSuggestionLists>(EMPTY);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    async function load() {
      const cached = await readMerchantCache();
      const cache = cached ?? (navigator.onLine ? await refreshMerchantCache() : null);
      if (cancelled || !cache) return;
      setLists({ frequent: cache.frequent, known: cache.known });
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return enabled ? lists : EMPTY;
}
