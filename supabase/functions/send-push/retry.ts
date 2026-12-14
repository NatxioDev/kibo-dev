/**
 * Política de reintentos de push (KIBO-106).
 *
 * El primer envío lo dispara la app; si falla, el cron `push-retry` vuelve a
 * invocar `send-push` con este backoff. Después del último reintento la
 * notificación queda en `failed` y no se vuelve a intentar.
 *
 * Debe coincidir con `private.push_retry_delays()` en la migración
 * 20261214230000_push_retries_and_retention.sql.
 */
export const RETRY_DELAYS_MS = [
  60 * 1000, // 1 min
  5 * 60 * 1000, // 5 min
  30 * 60 * 1000, // 30 min
  2 * 60 * 60 * 1000, // 2 h
  6 * 60 * 60 * 1000, // 6 h
] as const;

export const MAX_RETRIES = RETRY_DELAYS_MS.length;

/** Tiempo que un envío en curso bloquea la fila antes de que el cron la libere. */
export const LEASE_MS = 5 * 60 * 1000;

/**
 * Cuánto esperar antes del próximo envío, o `null` si ya no se reintenta.
 * `attempts` cuenta los envíos hechos, incluido el que acaba de fallar.
 */
export function nextRetryDelay(attempts: number): number | null {
  if (!Number.isInteger(attempts) || attempts < 1) {
    return RETRY_DELAYS_MS[0];
  }

  return RETRY_DELAYS_MS[attempts - 1] ?? null;
}
