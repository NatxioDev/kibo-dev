import { describe, expect, it } from "vitest";
import {
  dependentOwners,
  dependentsRpcPayload,
  foldDependentCents,
  responsibleFor,
} from "./dependents";
import { buildExpenseBreakdown } from "./expenseBreakdown";
import { buildItemizedPayload, type ItemizedDraft } from "./itemizedPayload";
import { resolveSplitDraft } from "./resolveSplit";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BETO = "00000000-0000-0000-0000-00000000000b";

describe("dependentOwners", () => {
  const people = [ANA, "guest:clau", "guest:mati"];

  it("asocia cada niño del reparto con su adulto", () => {
    const result = dependentOwners(
      [
        { id: "guest:clau", name: "Clau" },
        { id: "guest:mati", name: "Mati", responsibleId: ANA },
        { id: "guest:lu", name: "Lu", responsibleId: "me" },
      ],
      people,
      "me",
    );
    expect(result).toEqual({ ok: true, owners: new Map([["guest:mati", ANA]]) });
  });

  it("el adulto tiene que estar en el reparto y no ser otro niño", () => {
    expect(
      dependentOwners([{ id: "guest:mati", name: "Mati", responsibleId: BETO }], people, "me"),
    ).toEqual({ ok: false, error: "Elige quién paga por Mati." });
    expect(
      dependentOwners(
        [
          { id: "guest:clau", name: "Clau", responsibleId: "me" },
          { id: "guest:mati", name: "Mati", responsibleId: "guest:clau" },
        ],
        people,
        "me",
      ).ok,
    ).toBe(false);
  });
});

describe("foldDependentCents y responsibleFor", () => {
  it("suma la parte del niño a la de su adulto", () => {
    const folded = foldDependentCents(
      new Map([
        ["me", 2000],
        [ANA, 3000],
        ["guest:mati", 1000],
      ]),
      new Map([["guest:mati", ANA]]),
    );
    expect(folded).toEqual(new Map([["me", 2000], [ANA, 4000]]));
  });

  it("guarda al invitado responsable por su posición", () => {
    expect(responsibleFor("me", "me", [])).toEqual({ kind: "payer" });
    expect(responsibleFor(ANA, "me", [])).toEqual({ kind: "user", userId: ANA });
    expect(responsibleFor("guest:b", "me", ["guest:a", "guest:b"])).toEqual({
      kind: "guest",
      guestIndex: 1,
    });
    expect(responsibleFor("guest:z", "me", ["guest:a"])).toBeNull();
  });

  it("arma el pedido para la base", () => {
    expect(
      dependentsRpcPayload(
        [{ name: "Mati", amount: 10, responsible: { kind: "guest", guestIndex: 0 }, claims: [{ itemIndex: 1, weight: 1 }] }],
        "",
      ),
    ).toEqual([
      {
        name: "Mati",
        amount: 10,
        responsible: { kind: "guest", guest_index: 0 },
        claims: [{ item_index: 1, weight: 1 }],
      },
    ]);
  });
});

describe("resolveSplitDraft con niños a cargo", () => {
  const base = {
    totalAmount: 120,
    currency: "BOB" as const,
    date: "2026-12-30",
    merchant: "El Bosque",
    description: null,
    categoryId: null,
    paymentMethodId: null,
  };

  it("partes iguales: el niño cuenta como una persona y su parte va al adulto", () => {
    const result = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "equal",
        friendIds: [ANA, "guest:clau", "guest:mati"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [
          { id: "guest:clau", name: "Clau" },
          { id: "guest:mati", name: "Mati", responsibleId: "guest:clau" },
        ],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.split.payerAmount).toBe(30);
    expect(result.split.participants).toEqual([{ userId: ANA, amount: 30 }]);
    expect(result.split.guests).toEqual([{ name: "Clau", amount: 60 }]);
    expect(result.split.dependents).toEqual([
      { name: "Mati", amount: 30, responsible: { kind: "guest", guestIndex: 0 } },
    ]);
  });

  it("un niño tuyo suma a tu parte aunque no hayas consumido", () => {
    const result = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: false,
        mode: "equal",
        friendIds: [ANA, "guest:lu"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [{ id: "guest:lu", name: "Lu", responsibleId: "me" }],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.split.payerConsumes).toBe(true);
    expect(result.split.payerAmount).toBe(60);
    expect(result.split.participants).toEqual([{ userId: ANA, amount: 60 }]);
    expect(result.split.guests).toEqual([]);
    expect(result.split.dependents).toEqual([
      { name: "Lu", amount: 60, responsible: { kind: "payer" } },
    ]);
  });

  it("con solo tus niños no hay nada que dividir", () => {
    const result = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "equal",
        friendIds: ["guest:lu"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [{ id: "guest:lu", name: "Lu", responsibleId: "me" }],
      },
    });
    expect(result.ok).toBe(false);
  });
});

describe("buildItemizedPayload con niños a cargo", () => {
  // 2 jarras (60) entre Ana, su hijo Mati y yo; pizza (40) mía.
  const draft: ItemizedDraft = {
    payerId: "me",
    participantIds: ["me", ANA, "guest:mati"],
    guests: [{ id: "guest:mati", name: "Mati", responsibleId: ANA }],
    lines: [
      {
        id: "jarras",
        name: "Jarra de jugo",
        quantity: 2,
        unitPriceCents: 3000,
        totalCents: 6000,
        source: "manual",
        claims: [
          { participantId: "me", weight: 1 },
          { participantId: ANA, weight: 1 },
          { participantId: "guest:mati", weight: 1 },
        ],
      },
      {
        id: "pizza",
        name: "Pizza",
        quantity: 1,
        unitPriceCents: 4000,
        totalCents: 4000,
        source: "manual",
        claims: [{ participantId: "me", weight: 1 }],
      },
    ],
    adjustments: [],
  };

  it("la parte del niño va a su adulto y sus productos quedan aparte", () => {
    const result = buildItemizedPayload(draft);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.payerAmount).toBe(60);
    expect(result.data.participants).toEqual([{ user_id: ANA, amount: 40 }]);
    expect(result.data.items[0].claims).toEqual([
      { user_id: "me", weight: 1 },
      { user_id: ANA, weight: 1 },
    ]);
    expect(result.data.dependents).toEqual([
      {
        name: "Mati",
        amount: 20,
        responsible: { kind: "user", userId: ANA },
        claims: [{ itemIndex: 0, weight: 1 }],
      },
    ]);
  });
});

describe("buildExpenseBreakdown con niños a cargo", () => {
  it("muestra al niño después de su adulto y separa sus partes", () => {
    const breakdown = buildExpenseBreakdown({
      payerId: BETO,
      meId: BETO,
      totalCents: 10000,
      shares: [
        { userId: BETO, name: "Beto", amountCents: 6000, consumes: true },
        { userId: ANA, name: "Ana", amountCents: 4000, consumes: true },
      ],
      guests: [],
      items: [
        {
          id: "jarras",
          name: "Jarra de jugo",
          quantity: 2,
          lineTotalCents: 6000,
          claims: [
            { userId: BETO, weight: 1 },
            { userId: ANA, weight: 1 },
            { dependentId: "d1", weight: 1 },
          ],
        },
        { id: "pizza", name: "Pizza", quantity: 1, lineTotalCents: 4000, claims: [{ userId: BETO, weight: 1 }] },
      ],
      adjustments: [],
      dependents: [
        { id: "d1", name: "Mati", amountCents: 2000, responsibleUserId: ANA, responsibleGuestId: null },
      ],
    });
    expect(breakdown.people.map((person) => [person.name, person.role, person.totalCents])).toEqual([
      ["Beto", "payer", 6000],
      ["Ana", "friend", 2000],
      ["Mati", "child", 2000],
    ]);
    const ana = breakdown.people[1];
    expect(ana.paysCents).toBe(4000);
    expect(ana.dependentNames).toEqual(["Mati"]);
    const mati = breakdown.people[2];
    expect(mati.responsibleName).toBe("Ana");
    expect(mati.lines).toEqual([{ label: "2 × Jarra de jugo · compartido entre 3", amountCents: 2000 }]);
    expect(mati.adjustmentsCents).toBe(0);
  });
});
