import type {
  MerchantOption,
  MerchantSignal,
  MerchantSuggestions,
} from "@/features/merchants/domain/models";

/** Con menos gastos que esto no se muestran chips. */
export const MIN_EXPENSES_FOR_CHIPS = 5;
/** Un comercio entra en los chips desde este número de usos. */
export const MIN_USES_FOR_CHIP = 2;
export const MAX_FREQUENT_CHIPS = 5;
export const MAX_KNOWN_MERCHANTS = 50;
export const MAX_AUTOCOMPLETE = 5;

const HALF_LIFE_DAYS = 30;
const ACTIVE_MONTH_WEIGHT = 0.5;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Clave para comparar comercios: minúsculas, espacios simples y sin tildes.
 * La función SQL list_merchant_signals agrupa con la misma regla.
 */
export function normalizeMerchant(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function daysSince(date: string, today: Date): number {
  const then = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(then)) return Number.POSITIVE_INFINITY;
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.max(0, (now - then) / DAY_MS);
}

/**
 * Puntaje de un comercio: los usos pesan menos cuanto más viejo es el último
 * (se reducen a la mitad cada 30 días) y suma medio punto por cada mes activo
 * de los últimos 6.
 */
export function merchantScore(signal: MerchantSignal, today: Date): number {
  const decay = Math.pow(0.5, daysSince(signal.lastUsedAt, today) / HALF_LIFE_DAYS);
  return signal.uses * decay + ACTIVE_MONTH_WEIGHT * signal.activeMonths;
}

function toOption(signal: MerchantSignal): MerchantOption {
  return { key: signal.key, name: signal.displayName, uses: signal.uses };
}

/** Ordena por puntaje; empates por último uso y después alfabético. */
export function rankMerchants(
  signals: MerchantSignal[],
  today: Date = new Date(),
): MerchantSuggestions {
  const valid = signals.filter((signal) => signal.key && signal.displayName.trim());
  const scored = valid.map((signal) => ({ signal, score: merchantScore(signal, today) }));
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.signal.lastUsedAt.localeCompare(a.signal.lastUsedAt) ||
      a.signal.displayName.localeCompare(b.signal.displayName, "es"),
  );

  const known = scored.slice(0, MAX_KNOWN_MERCHANTS).map(({ signal }) => toOption(signal));
  const totalExpenses = valid[0]?.totalExpenses ?? 0;
  const frequent =
    totalExpenses < MIN_EXPENSES_FOR_CHIPS
      ? []
      : scored
          .filter(({ signal }) => signal.uses >= MIN_USES_FOR_CHIP)
          .slice(0, MAX_FREQUENT_CHIPS)
          .map(({ signal }) => toOption(signal));

  return { frequent, known };
}

/**
 * Sugerencias mientras se escribe: primero los que empiezan con el texto,
 * después los que lo contienen, sin importar mayúsculas ni tildes. No repite
 * el comercio que ya está escrito tal cual.
 */
export function filterMerchants(
  options: MerchantOption[],
  query: string,
  limit = MAX_AUTOCOMPLETE,
): MerchantOption[] {
  const needle = normalizeMerchant(query);
  if (!needle) return [];

  const startsWith: MerchantOption[] = [];
  const contains: MerchantOption[] = [];
  for (const option of options) {
    const name = normalizeMerchant(option.name);
    if (name === needle) continue;
    if (name.startsWith(needle)) startsWith.push(option);
    else if (name.includes(needle)) contains.push(option);
  }
  return [...startsWith, ...contains].slice(0, limit);
}
