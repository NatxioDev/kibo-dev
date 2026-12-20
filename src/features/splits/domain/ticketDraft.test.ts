import { describe, expect, it } from "vitest";
import { computeItemizedSplit } from "./itemizedSplit";
import { lineWeights, toItemizedDraft, type TicketLineInput } from "./ticketDraft";

const people = ["me", "ana", "beto"];
const beers: TicketLineInput = { id: "b", name: "Cerveza", quantity: 6, unitPriceCents: 2800, source: "manual" };

describe("lineWeights", () => {
  it("sin asignaciones la línea es de todos", () => {
    expect(lineWeights(beers, undefined, people)).toEqual([]);
  });

  it("con todas las unidades asignadas usa las unidades", () => {
    expect(lineWeights(beers, { ana: 4, beto: 2 }, people)).toEqual([
      { participantId: "ana", weight: 4 },
      { participantId: "beto", weight: 2 },
    ]);
  });

  it("las unidades sin asignar se reparten entre todos", () => {
    // Ana 2 de 6: le tocan sus 2 y un tercio de las 4 restantes.
    const weights = lineWeights(beers, { ana: 2 }, people);
    expect(weights).toEqual([
      { participantId: "me", weight: 4 },
      { participantId: "ana", weight: 10 },
      { participantId: "beto", weight: 4 },
    ]);
    const result = computeItemizedSplit({
      payerId: "me",
      participantIds: people,
      lines: [{ id: "b", totalCents: 16800, claims: weights }],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    const ana = result.data.participants.find((p) => p.participantId === "ana");
    // 2 × 28 + 4 × 28 / 3 = 56 + 37,33
    expect(ana?.totalCents).toBe(9333);
  });

  it("una línea sin unidades usa una parte por persona", () => {
    const pique = { ...beers, quantity: 1, unitPriceCents: 14500 };
    expect(lineWeights(pique, { ana: 1, me: 1 }, people)).toEqual([
      { participantId: "ana", weight: 1 },
      { participantId: "me", weight: 1 },
    ]);
  });

  it("ignora asignaciones de quien ya no está", () => {
    expect(lineWeights({ ...beers, quantity: 1 }, { zoe: 1 }, people)).toEqual([]);
  });
});

describe("toItemizedDraft", () => {
  it("arma el borrador con quien pagó primero y la propina", () => {
    const draft = toItemizedDraft({
      lines: [beers],
      claims: { b: { ana: 6 } },
      friendIds: ["ana", "beto"],
      tip: { kind: "percent", basisPoints: 1000, split: "proportional" },
    });
    expect(draft.participantIds).toEqual(["me", "ana", "beto"]);
    expect(draft.lines[0].totalCents).toBe(16800);
    expect(draft.adjustments).toEqual([
      { id: "tip", kind: "tip", mode: "percent", value: 1000, split: "proportional" },
    ]);
  });

  it("suma los cargos del ticket como ajuste proporcional", () => {
    const draft = toItemizedDraft({
      lines: [beers],
      claims: {},
      friendIds: ["ana"],
      tip: { kind: "none" },
      otherChargesCents: -500,
    });
    expect(draft.adjustments).toEqual([
      { id: "charges", kind: "discount", mode: "fixed", value: 500, split: "proportional" },
    ]);
  });

  it("sin propina no agrega ajustes", () => {
    const draft = toItemizedDraft({ lines: [beers], claims: {}, friendIds: ["ana"], tip: { kind: "none" } });
    expect(draft.adjustments).toEqual([]);
  });
});
