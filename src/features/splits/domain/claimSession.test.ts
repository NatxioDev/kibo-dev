import { describe, expect, it } from "vitest";
import { unitsShareCents } from "./claimSession";

const jugs = { quantity: 2, unitPrice: 30, lineTotal: 60 };

describe("unitsShareCents", () => {
  it("con unidades libres, cada una al precio unitario", () => {
    expect(unitsShareCents(jugs, 1, 0)).toBe(3000);
    expect(unitsShareCents(jugs, 1, 1)).toBe(3000);
  });

  it("2 jarras marcadas por 3: un tercio del total", () => {
    expect(unitsShareCents(jugs, 1, 2)).toBe(2000);
  });

  it("sin unidades marcadas no pone nada", () => {
    expect(unitsShareCents(jugs, 0, 2)).toBe(0);
  });
});
