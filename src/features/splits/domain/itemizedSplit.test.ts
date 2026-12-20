import { describe, expect, it } from "vitest";
import {
  allocateByWeights,
  computeItemizedSplit,
  lineTotalCents,
  percentOf,
  type ItemizedSplitInput,
} from "./itemizedSplit";

function totals(input: ItemizedSplitInput): Record<string, number> {
  const result = computeItemizedSplit(input);
  if (!result.success) throw new Error(result.error);
  return Object.fromEntries(
    result.data.participants.map((p) => [p.participantId, p.totalCents]),
  );
}

function sumOf(record: Record<string, number>): number {
  return Object.values(record).reduce((acc, cents) => acc + cents, 0);
}

describe("lineTotalCents y percentOf", () => {
  it("multiplica cantidad por precio sin errores de coma flotante", () => {
    expect(lineTotalCents(3, 2500)).toBe(7500);
    expect(lineTotalCents(0.35, 1999)).toBe(700);
    expect(lineTotalCents(1.1, 1000)).toBe(1100);
  });

  it("redondea el porcentaje al centavo, la mitad hacia arriba", () => {
    expect(percentOf(10000, 1000)).toBe(1000);
    expect(percentOf(12345, 1000)).toBe(1235);
    expect(percentOf(12344, 1000)).toBe(1234);
    expect(percentOf(0, 1000)).toBe(0);
  });
});

describe("allocateByWeights", () => {
  it("suma exacto y desempata a favor de quien pagó", () => {
    const result = allocateByWeights(
      100,
      [
        { id: "b", weight: 1 },
        { id: "payer", weight: 1 },
        { id: "a", weight: 1 },
      ],
      "payer",
    );
    expect(result.get("payer")).toBe(34);
    expect(result.get("a")).toBe(33);
    expect(result.get("b")).toBe(33);
  });

  it("respeta las unidades de cada uno", () => {
    const result = allocateByWeights(
      9000,
      [
        { id: "a", weight: 2 },
        { id: "b", weight: 1 },
      ],
      "x",
    );
    expect(result.get("a")).toBe(6000);
    expect(result.get("b")).toBe(3000);
  });
});

describe("computeItemizedSplit", () => {
  const base: ItemizedSplitInput = {
    payerId: "yo",
    participantIds: ["yo", "ana", "beto"],
    lines: [],
  };

  it("asigna productos individuales y compartidos", () => {
    const result = totals({
      ...base,
      lines: [
        { id: "pique", totalCents: 9000, claims: [] },
        { id: "cerveza-ana", totalCents: 2500, claims: [{ participantId: "ana", weight: 1 }] },
        {
          id: "jarra",
          totalCents: 4000,
          claims: [
            { participantId: "yo", weight: 1 },
            { participantId: "beto", weight: 1 },
          ],
        },
      ],
    });
    expect(result).toEqual({ yo: 5000, ana: 5500, beto: 5000 });
  });

  it("los centavos que sobran no se pierden y van primero a quien pagó", () => {
    const result = totals({
      ...base,
      lines: [{ id: "x", totalCents: 1000, claims: [] }],
    });
    expect(result).toEqual({ yo: 334, ana: 333, beto: 333 });
    expect(sumOf(result)).toBe(1000);
  });

  it("no depende del orden de las líneas ni de las personas", () => {
    const lines = [
      { id: "a", totalCents: 1001, claims: [] },
      { id: "b", totalCents: 777, claims: [{ participantId: "ana", weight: 2 }, { participantId: "beto", weight: 1 }] },
      { id: "c", totalCents: 333, claims: [{ participantId: "yo", weight: 1 }, { participantId: "beto", weight: 1 }] },
    ];
    const one = totals({ ...base, lines });
    const two = totals({
      payerId: "yo",
      participantIds: ["beto", "yo", "ana"],
      lines: [...lines].reverse(),
    });
    expect(two).toEqual(one);
    expect(sumOf(one)).toBe(2111);
  });

  it("reparte la propina en proporción a lo consumido", () => {
    const result = computeItemizedSplit({
      ...base,
      lines: [
        { id: "a", totalCents: 6000, claims: [{ participantId: "ana", weight: 1 }] },
        { id: "b", totalCents: 3000, claims: [{ participantId: "beto", weight: 1 }] },
        { id: "c", totalCents: 1000, claims: [{ participantId: "yo", weight: 1 }] },
      ],
      adjustments: [{ id: "propina", kind: "tip", mode: "percent", value: 1000, split: "proportional" }],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.subtotalCents).toBe(10000);
    expect(result.data.totalCents).toBe(11000);
    const byId = Object.fromEntries(result.data.participants.map((p) => [p.participantId, p]));
    expect(byId.ana).toMatchObject({ consumedCents: 6000, adjustmentsCents: 600, totalCents: 6600 });
    expect(byId.beto).toMatchObject({ consumedCents: 3000, adjustmentsCents: 300, totalCents: 3300 });
    expect(byId.yo).toMatchObject({ consumedCents: 1000, adjustmentsCents: 100, totalCents: 1100 });
  });

  it("permite propina en partes iguales, cubierto por persona y descuento", () => {
    const result = totals({
      ...base,
      lines: [
        { id: "a", totalCents: 6000, claims: [{ participantId: "ana", weight: 1 }] },
        { id: "b", totalCents: 3000, claims: [{ participantId: "beto", weight: 1 }] },
        { id: "c", totalCents: 1000, claims: [{ participantId: "yo", weight: 1 }] },
      ],
      adjustments: [
        { id: "propina", kind: "tip", mode: "fixed", value: 1000, split: "equal" },
        { id: "cubierto", kind: "cover", mode: "fixed", value: 500, split: "per_person", appliesTo: ["ana", "beto"] },
        { id: "promo", kind: "discount", mode: "percent", value: 1000, split: "proportional" },
      ],
    });
    // propina 1000 / 3 -> 334 (yo), 333, 333; cubierto 500 a ana y beto; descuento 10 % proporcional
    expect(result).toEqual({
      ana: 6000 + 333 + 500 - 600,
      beto: 3000 + 333 + 500 - 300,
      yo: 1000 + 334 - 100,
    });
    expect(sumOf(result)).toBe(10000 + 1000 + 1000 - 1000);
  });

  it("un porcentaje con appliesTo se calcula sobre lo que consumieron esas personas", () => {
    const result = totals({
      ...base,
      lines: [
        { id: "a", totalCents: 6000, claims: [{ participantId: "ana", weight: 1 }] },
        { id: "b", totalCents: 4000, claims: [{ participantId: "beto", weight: 1 }] },
      ],
      adjustments: [
        { id: "iva", kind: "tax", mode: "percent", value: 1300, split: "proportional", appliesTo: ["ana"] },
      ],
    });
    expect(result).toEqual({ yo: 0, ana: 6780, beto: 4000 });
  });

  it("distingue lo consumido del importe final", () => {
    const result = computeItemizedSplit({
      ...base,
      lines: [{ id: "a", totalCents: 3000, claims: [] }],
      adjustments: [{ id: "cubierto", kind: "cover", mode: "fixed", value: 200, split: "per_person" }],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    for (const p of result.data.participants) {
      expect(p.consumedCents).toBe(1000);
      expect(p.totalCents).toBe(1200);
    }
    expect(result.data.adjustmentsCents).toEqual([{ id: "cubierto", amountCents: 600 }]);
  });

  it("con 15 personas y muchas líneas la suma da el total al centavo", () => {
    const people = Array.from({ length: 15 }, (_, i) => `p${i}`);
    const lines = Array.from({ length: 40 }, (_, i) => ({
      id: `l${i}`,
      totalCents: 1000 + i * 37,
      claims:
        i % 3 === 0
          ? []
          : people.filter((_, j) => (i + j) % 4 === 0).map((participantId) => ({ participantId, weight: 1 + (i % 2) })),
    }));
    const result = computeItemizedSplit({
      payerId: "p0",
      participantIds: people,
      lines,
      adjustments: [{ id: "propina", kind: "tip", mode: "percent", value: 1000, split: "proportional" }],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    const sum = result.data.participants.reduce((acc, p) => acc + p.totalCents, 0);
    expect(sum).toBe(result.data.totalCents);
  });

  it("valida personas, productos y asignaciones", () => {
    const cases: [ItemizedSplitInput, string][] = [
      [{ ...base, participantIds: [] , lines: [{ id: "a", totalCents: 100, claims: [] }] }, "al menos una persona"],
      [{ ...base, participantIds: ["yo", "ana", "ana"], lines: [{ id: "a", totalCents: 100, claims: [] }] }, "repetida"],
      [{ ...base, payerId: "otro", lines: [{ id: "a", totalCents: 100, claims: [] }] }, "Quien pagó"],
      [{ ...base, lines: [] }, "al menos un producto"],
      [{ ...base, lines: [{ id: "a", totalCents: 0, claims: [] }] }, "mayor a 0"],
      [{ ...base, lines: [{ id: "a", totalCents: 100, claims: [{ participantId: "zoe", weight: 1 }] }] }, "no está en el reparto"],
      [{ ...base, lines: [{ id: "a", totalCents: 100, claims: [{ participantId: "ana", weight: 0 }] }] }, "entero mayor a 0"],
      [{ ...base, lines: [{ id: "a", totalCents: 100, claims: [{ participantId: "ana", weight: 1 }, { participantId: "ana", weight: 1 }] }] }, "dos veces"],
      [{ ...base, lines: [{ id: "a", totalCents: 100, claims: [] }, { id: "a", totalCents: 100, claims: [] }] }, "producto repetido"],
      [{ ...base, lines: [{ id: "a", totalCents: 100, claims: [] }], adjustments: [{ id: "x", kind: "tip", mode: "percent", value: 20000, split: "proportional" }] }, "100 %"],
      [{ ...base, lines: [{ id: "a", totalCents: 100, claims: [] }], adjustments: [{ id: "x", kind: "discount", mode: "fixed", value: 500, split: "equal" }] }, "negativo"],
    ];
    for (const [input, message] of cases) {
      const result = computeItemizedSplit(input);
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error).toContain(message);
    }
  });

  it("rechaza más de 30 personas", () => {
    const people = Array.from({ length: 31 }, (_, i) => `p${i}`);
    const result = computeItemizedSplit({
      payerId: "p0",
      participantIds: people,
      lines: [{ id: "a", totalCents: 100, claims: [] }],
    });
    expect(result.success).toBe(false);
  });
});
