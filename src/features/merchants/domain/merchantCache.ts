import type {
  MerchantOption,
  UserMerchantSuggestions,
} from "@/features/merchants/domain/models";

export const MERCHANT_CACHE_VERSION = 1;

/** Lista de comercios guardada en el teléfono. `public/offline.html` lee la misma forma. */
export type MerchantCache = {
  version: typeof MERCHANT_CACHE_VERSION;
  userId: string;
  savedAt: string;
  frequent: MerchantOption[];
  known: MerchantOption[];
};

export function toMerchantCache(
  suggestions: UserMerchantSuggestions,
  now: Date = new Date(),
): MerchantCache {
  return {
    version: MERCHANT_CACHE_VERSION,
    userId: suggestions.userId,
    savedAt: now.toISOString(),
    frequent: suggestions.frequent,
    known: suggestions.known,
  };
}

function isOption(value: unknown): value is MerchantOption {
  if (!value || typeof value !== "object") return false;
  const option = value as Record<string, unknown>;
  return (
    typeof option.key === "string" &&
    typeof option.name === "string" &&
    typeof option.uses === "number"
  );
}

/**
 * Valida lo leído del teléfono. Si `currentUserId` se conoce y no coincide,
 * la lista es de otra cuenta y no se usa.
 */
export function readableMerchantCache(
  value: unknown,
  currentUserId: string | null,
): MerchantCache | null {
  if (!value || typeof value !== "object") return null;
  const cache = value as Partial<MerchantCache>;
  if (cache.version !== MERCHANT_CACHE_VERSION) return null;
  if (typeof cache.userId !== "string" || !cache.userId) return null;
  if (currentUserId && cache.userId !== currentUserId) return null;
  if (!Array.isArray(cache.frequent) || !Array.isArray(cache.known)) return null;
  return {
    version: MERCHANT_CACHE_VERSION,
    userId: cache.userId,
    savedAt: typeof cache.savedAt === "string" ? cache.savedAt : "",
    frequent: cache.frequent.filter(isOption),
    known: cache.known.filter(isOption),
  };
}
