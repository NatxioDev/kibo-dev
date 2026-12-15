import { describe, expect, it } from "vitest";
import { MAX_RETRIES, nextRetryDelay } from "./retry";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe("nextRetryDelay", () => {
  it("sigue el backoff 1m / 5m / 30m / 2h / 6h", () => {
    expect(nextRetryDelay(1)).toBe(MINUTE);
    expect(nextRetryDelay(2)).toBe(5 * MINUTE);
    expect(nextRetryDelay(3)).toBe(30 * MINUTE);
    expect(nextRetryDelay(4)).toBe(2 * HOUR);
    expect(nextRetryDelay(5)).toBe(6 * HOUR);
  });

  it("deja de reintentar después de 5 reintentos", () => {
    expect(MAX_RETRIES).toBe(5);
    expect(nextRetryDelay(6)).toBeNull();
    expect(nextRetryDelay(20)).toBeNull();
  });

  it("trata un contador inválido como el primer fallo", () => {
    expect(nextRetryDelay(0)).toBe(MINUTE);
    expect(nextRetryDelay(Number.NaN)).toBe(MINUTE);
  });
});
