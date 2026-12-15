import { describe, expect, it } from "vitest";
import {
  equalPercents,
  percentRemainingBasisPoints,
  splitByPercent,
  toBasisPoints,
} from "./splitAmount";

describe("toBasisPoints", () => {
  it("convierte porcentajes con decimales sin errores de coma flotante", () => {
    expect(toBasisPoints(33.33)).toBe(3333);
    expect(toBasisPoints(0.1 + 0.2)).toBe(30);
    expect(toBasisPoints(Number.NaN)).toBe(0);
  });
});

describe("percentRemainingBasisPoints", () => {
  it("dice cuánto falta o sobra para 100 %", () => {
    expect(percentRemainingBasisPoints([50, 30])).toBe(2000);
    expect(percentRemainingBasisPoints([60, 50])).toBe(-1000);
    expect(percentRemainingBasisPoints([33.34, 33.33, 33.33])).toBe(0);
  });
});

describe("splitByPercent", () => {
  it("reparte el total y deja los centavos sobrantes en la primera parte", () => {
    expect(splitByPercent(100, [33.34, 33.33, 33.33])).toEqual([3334, 3333, 3333]);
    expect(splitByPercent(10, [33.33, 33.33, 33.34])).toEqual([334, 333, 333]);
  });

  it("suma exactamente el total cuando los porcentajes llegan a 100", () => {
    const cents = splitByPercent(487.35, [12.5, 40, 47.5]);
    expect(cents.reduce((acc, value) => acc + value, 0)).toBe(48735);
  });

  it("no ajusta centavos si los porcentajes no llegan a 100", () => {
    expect(splitByPercent(100, [50, 30])).toEqual([5000, 3000]);
  });

  it("trata porcentajes vacíos o negativos como cero", () => {
    expect(splitByPercent(100, [100, 0])).toEqual([10000, 0]);
    expect(splitByPercent(100, [110, -10])).toEqual([11000, 0]);
  });
});

describe("equalPercents", () => {
  it("parte 100 % en partes iguales", () => {
    expect(equalPercents(2)).toEqual([50, 50]);
    expect(equalPercents(3)).toEqual([33.34, 33.33, 33.33]);
    expect(equalPercents(0)).toEqual([]);
  });
});
