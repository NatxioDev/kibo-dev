import { describe, expect, it } from "vitest";
import {
  adjustmentsLabel,
  buildExpenseBreakdown,
  itemLineLabel,
  type BreakdownInput,
} from "./expenseBreakdown";

const ME = "00000000-0000-0000-0000-000000000001";
const FABIO = "00000000-0000-0000-0000-000000000002";
const KIKI = "00000000-0000-0000-0000-000000000003";
const CLAU = "10000000-0000-0000-0000-000000000001";

// El Bosque: 361,00 de productos + propina 10 % = 397,10.
const elBosque: BreakdownInput = {
  payerId: ME,
  meId: ME,
  totalCents: 39710,
  shares: [
    { userId: ME, name: "Nacho", amountCents: 12100, consumes: true },
    { userId: KIKI, name: "Kiki", amountCents: 7700, consumes: true },
    { userId: FABIO, name: "Fabio", amountCents: 11440, consumes: true },
  ],
  guests: [{ id: CLAU, name: "Clau", amountCents: 8470, status: "pending", claimedBy: null }],
  items: [
    {
      id: "a",
      name: "Pique macho",
      quantity: 1,
      lineTotalCents: 12000,
      claims: [
        { userId: ME, weight: 1 },
        { userId: FABIO, weight: 1 },
      ],
    },
    { id: "b", name: "Silpancho", quantity: 1, lineTotalCents: 5500, claims: [{ userId: KIKI, weight: 1 }] },
    { id: "c", name: "Milanesa", quantity: 1, lineTotalCents: 6200, claims: [{ guestId: CLAU, weight: 1 }] },
    {
      id: "d",
      name: "Limonada",
      quantity: 2,
      lineTotalCents: 3000,
      claims: [
        { userId: KIKI, weight: 1 },
        { guestId: CLAU, weight: 1 },
      ],
    },
    {
      id: "e",
      name: "Cerveza",
      quantity: 3,
      lineTotalCents: 6600,
      claims: [
        { userId: ME, weight: 1 },
        { userId: FABIO, weight: 2 },
      ],
    },
    { id: "f", name: "Helado", quantity: 1, lineTotalCents: 2800, claims: [{ userId: ME, weight: 1 }] },
  ],
  adjustments: [{ kind: "tip", isPercent: true, value: 1000 }],
};

describe("buildExpenseBreakdown", () => {
  it("lists who had what, with the payer first and guests last", () => {
    const result = buildExpenseBreakdown(elBosque);
    expect(result.mode).toBe("items");
    expect(result.people.map((p) => p.name)).toEqual(["Nacho", "Fabio", "Kiki", "Clau"]);

    const [me, fabio, kiki, clau] = result.people;
    expect(me.role).toBe("payer");
    expect(me.isMe).toBe(true);
    expect(me.lines).toEqual([
      { label: "Pique macho · compartido entre 2", amountCents: 6000 },
      { label: "1 × Cerveza", amountCents: 2200 },
      { label: "Helado", amountCents: 2800 },
    ]);
    expect(me.adjustmentsCents).toBe(1100);
    expect(fabio.lines.map((l) => l.amountCents)).toEqual([6000, 4400]);
    expect(fabio.adjustmentsCents).toBe(1040);
    expect(kiki.lines.map((l) => l.label)).toEqual(["Silpancho", "1 × Limonada"]);
    expect(clau.role).toBe("guest");
    expect(clau.guestStatus).toBe("pending");
    expect(clau.totalCents).toBe(8470);
    expect(clau.adjustmentsCents).toBe(770);

    expect(result.adjustmentsLabel).toBe("Propina 10 %");
    expect(result.adjustmentsTotalCents).toBe(3610);
    expect(result.totalCents).toBe(39710);
  });

  it("moves a guest who joined Kibo to their own account", () => {
    const result = buildExpenseBreakdown({
      ...elBosque,
      shares: [...elBosque.shares, { userId: "u-clau", name: "Clau R", amountCents: 8470, consumes: true }],
      guests: [{ ...elBosque.guests[0], status: "claimed", claimedBy: "u-clau" }],
    });
    const clau = result.people.find((p) => p.name === "Clau R");
    expect(clau?.role).toBe("friend");
    expect(clau?.lines.map((l) => l.label)).toEqual(["Milanesa", "1 × Limonada"]);
    expect(result.people.some((p) => p.role === "guest")).toBe(false);
  });

  it("says equal parts when there are no items and amounts match", () => {
    const result = buildExpenseBreakdown({
      payerId: ME,
      meId: ME,
      totalCents: 48000,
      shares: [
        { userId: ME, name: "Nacho", amountCents: 12000, consumes: true },
        { userId: FABIO, name: "Carlos", amountCents: 12000, consumes: true },
        { userId: KIKI, name: "Steve", amountCents: 12000, consumes: true },
      ],
      guests: [{ id: CLAU, name: "Tefi", amountCents: 12000, status: "paid", claimedBy: null }],
      items: [],
      adjustments: [],
    });
    expect(result.mode).toBe("equal");
    expect(result.people).toHaveLength(4);
    expect(result.people.every((p) => p.lines.length === 0)).toBe(true);
    expect(result.adjustmentsLabel).toBeNull();
  });

  it("says by amounts when parts differ, and hides a payer who did not consume", () => {
    const result = buildExpenseBreakdown({
      payerId: ME,
      meId: ME,
      totalCents: 10000,
      shares: [
        { userId: ME, name: "Nacho", amountCents: 0, consumes: false },
        { userId: FABIO, name: "Fabio", amountCents: 6000, consumes: true },
        { userId: KIKI, name: "Kiki", amountCents: 4000, consumes: true },
      ],
      guests: [],
      items: [],
      adjustments: [],
    });
    expect(result.mode).toBe("amounts");
    expect(result.people.map((p) => p.name)).toEqual(["Fabio", "Kiki"]);
  });

  it("splits an unclaimed line among everyone", () => {
    const result = buildExpenseBreakdown({
      payerId: ME,
      meId: ME,
      totalCents: 1000,
      shares: [
        { userId: ME, name: "Nacho", amountCents: 500, consumes: true },
        { userId: FABIO, name: "Fabio", amountCents: 500, consumes: true },
      ],
      guests: [],
      items: [{ id: "a", name: "Pan", quantity: 1, lineTotalCents: 1000, claims: [] }],
      adjustments: [],
    });
    expect(result.people.map((p) => p.lines[0])).toEqual([
      { label: "Pan · compartido entre 2", amountCents: 500 },
      { label: "Pan · compartido entre 2", amountCents: 500 },
    ]);
    expect(result.people.every((p) => p.adjustmentsCents === 0)).toBe(true);
  });
});

describe("labels", () => {
  it("names items by how they were shared", () => {
    expect(itemLineLabel("Té", 1, 1, [1])).toBe("Té");
    expect(itemLineLabel("Té", 2, 2, [2])).toBe("2 × Té");
    expect(itemLineLabel("Carne", 1.5, 1, [1])).toBe("1,5 × Carne");
    expect(itemLineLabel("Té", 3, 2, [1, 2])).toBe("2 × Té");
    expect(itemLineLabel("Pizza", 1, 2, [1, 2])).toBe("Pizza · 2 de 3 partes");
  });

  it("names adjustments", () => {
    expect(adjustmentsLabel([])).toBeNull();
    expect(adjustmentsLabel([{ kind: "tip", isPercent: true, value: 1250 }])).toBe("Propina 12,5 %");
    expect(adjustmentsLabel([{ kind: "discount", isPercent: false, value: 500 }])).toBe("Descuento");
    expect(
      adjustmentsLabel([
        { kind: "tip", isPercent: true, value: 1000 },
        { kind: "cover", isPercent: false, value: 500 },
      ]),
    ).toBe("Propina y otros cargos");
  });
});
