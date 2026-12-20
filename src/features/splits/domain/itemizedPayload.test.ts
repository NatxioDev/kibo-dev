import { describe, expect, it } from "vitest";
import { buildItemizedPayload, type ItemizedDraft } from "./itemizedPayload";

const draft: ItemizedDraft = {
  payerId: "yo",
  participantIds: ["yo", "ana", "beto"],
  lines: [
    { id: "pique", name: " Pique macho ", quantity: 1, unitPriceCents: 9000, totalCents: 9000, source: "photo", claims: [] },
    {
      id: "cerveza",
      name: "Cerveza",
      quantity: 2,
      unitPriceCents: 500,
      totalCents: 1000,
      source: "manual",
      claims: [{ participantId: "ana", weight: 2 }],
    },
  ],
  adjustments: [{ id: "propina", kind: "tip", mode: "percent", value: 1000, split: "proportional" }],
};

describe("buildItemizedPayload", () => {
  it("arma el pedido con montos en la moneda y suma el total", () => {
    const result = buildItemizedPayload(draft);
    expect(result.success).toBe(true);
    if (!result.success) return;
    const payload = result.data;
    expect(payload.totalAmount).toBe(110);
    expect(payload.payerConsumes).toBe(true);
    expect(payload.payerAmount).toBe(33);
    expect(payload.participants).toEqual([
      { user_id: "ana", amount: 44 },
      { user_id: "beto", amount: 33 },
    ]);
    const parts = payload.payerAmount + payload.participants.reduce((acc, p) => acc + p.amount, 0);
    expect(Math.round(parts * 100)).toBe(11000);
    expect(payload.items[0]).toEqual({
      name: "Pique macho",
      quantity: 1,
      unit_price: 90,
      line_total: 90,
      source: "photo",
      claims: [],
    });
    expect(payload.items[1].claims).toEqual([{ user_id: "ana", weight: 2 }]);
    expect(payload.adjustments).toEqual([
      { kind: "tip", is_percent: true, value: 1000, split: "proportional", applies_to: null, amount: 10 },
    ]);
  });

  it("si quien pagó no consumió nada, su parte es 0", () => {
    const result = buildItemizedPayload({
      ...draft,
      lines: [{ ...draft.lines[1], claims: [{ participantId: "ana", weight: 1 }] }],
      adjustments: [],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.payerConsumes).toBe(false);
    expect(result.data.payerAmount).toBe(0);
    expect(result.data.participants).toEqual([{ user_id: "ana", amount: 10 }]);
  });

  it("pide al menos otra persona con algo asignado", () => {
    const result = buildItemizedPayload({
      ...draft,
      lines: [{ ...draft.lines[1], claims: [{ participantId: "yo", weight: 1 }] }],
      adjustments: [],
    });
    expect(result.success).toBe(false);
  });

  it("rechaza productos sin nombre", () => {
    const result = buildItemizedPayload({
      ...draft,
      lines: [{ ...draft.lines[0], name: "   " }],
    });
    expect(result.success).toBe(false);
  });
});
