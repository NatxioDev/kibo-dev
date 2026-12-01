import { describe, expect, it } from "vitest";
import {
  distributeRemainder,
  sharesMatchTotal,
  sharesRemainingCents,
} from "./splitAmount";

describe("sharesRemainingCents", () => {
  it("muestra lo que falta o sobra con centavos", () => {
    expect(sharesRemainingCents(100, 30, [20, 10])).toBe(4000);
    expect(sharesRemainingCents(60.5, 30.75, [20.5, 10])).toBe(-75);
    expect(sharesRemainingCents(60.5, 30.75, [20.5, 9.25])).toBe(0);
  });

  it("cuadra el total solo con suma exacta", () => {
    expect(sharesMatchTotal(60.5, 30.75, [20.5, 9.25])).toBe(true);
    expect(sharesMatchTotal(60.5, 30.75, [20.5, 9.2])).toBe(false);
    expect(sharesMatchTotal(0, 0, [])).toBe(false);
  });
});

describe("distributeRemainder", () => {
  it("reparte en partes iguales y deja el centavo sobrante al primero", () => {
    expect(distributeRemainder(100, 3)).toEqual([34, 33, 33]);
    expect(distributeRemainder(1000, 4)).toEqual([250, 250, 250, 250]);
  });

  it("no reparte cuando no falta nada o no hay campos", () => {
    expect(distributeRemainder(0, 2)).toEqual([0, 0]);
    expect(distributeRemainder(-50, 2)).toEqual([0, 0]);
    expect(distributeRemainder(100, 0)).toEqual([]);
  });

  it("suma exactamente lo que faltaba", () => {
    const shares = distributeRemainder(12345, 7);
    expect(shares.reduce((acc, cents) => acc + cents, 0)).toBe(12345);
    expect(shares[0]).toBe(1767);
    expect(shares.slice(1).every((cents) => cents === 1763)).toBe(true);
  });
});
