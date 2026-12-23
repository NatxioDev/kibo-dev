import { describe, expect, it } from "vitest";
import {
  guestShareMessage,
  isGuestId,
  normalizeGuestName,
  parseGuestNames,
} from "./guests";
import { resolveSplitDraft, sameSplitAmounts } from "./resolveSplit";

const ANA = "00000000-0000-0000-0000-000000000002";

const base = {
  totalAmount: 100,
  currency: "BOB" as const,
  date: "2026-12-23",
  merchant: "El Bosque",
  description: null,
  categoryId: null,
  paymentMethodId: null,
};

describe("guest names", () => {
  it("cleans spaces and cuts long names", () => {
    expect(normalizeGuestName("  sofi   rojas ")).toBe("sofi rojas");
    expect(normalizeGuestName("a".repeat(50))).toHaveLength(40);
    expect(normalizeGuestName("Mati\n")).toBe("Mati");
  });

  it("parses a pasted list without bullets or repeats", () => {
    expect(parseGuestNames("1. Sofi\n- Mati\n• Lu, Pato; sofi\n\n", ["Pato"])).toEqual([
      "Sofi",
      "Mati",
      "Lu",
    ]);
  });

  it("recognizes guest ids", () => {
    expect(isGuestId("guest:abc")).toBe(true);
    expect(isGuestId(ANA)).toBe(false);
  });

  it("builds the share message", () => {
    expect(
      guestShareMessage({
        guestName: "Sofi",
        amountLabel: "Bs 25,00",
        merchant: "El Bosque",
        url: "https://usekibo.app/i/x",
      }),
    ).toBe(
      "Hola Sofi, tu parte de El Bosque es Bs 25,00. Aquí la ves y me avisas cuando pagues: https://usekibo.app/i/x",
    );
  });
});

describe("resolveSplitDraft with guests", () => {
  it("splits equally between payer, friends and guests", () => {
    const result = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "equal",
        friendIds: [ANA, "guest:1", "guest:2"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [
          { id: "guest:1", name: " Sofi " },
          { id: "guest:2", name: "Mati" },
        ],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.split.payerAmount).toBe(25);
    expect(result.split.participants).toEqual([{ userId: ANA, amount: 25 }]);
    expect(result.split.guests).toEqual([
      { name: "Sofi", amount: 25 },
      { name: "Mati", amount: 25 },
    ]);
  });

  it("allows guests without friends", () => {
    const result = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "custom",
        friendIds: ["guest:1"],
        payerAmount: 60,
        friendAmounts: [{ userId: "guest:1", amount: 40 }],
        guests: [{ id: "guest:1", name: "Lu" }],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.split.participants).toEqual([]);
    expect(result.split.guests).toEqual([{ name: "Lu", amount: 40 }]);
  });

  it("keeps the leftover cent with the payer", () => {
    const result = resolveSplitDraft({
      ...base,
      totalAmount: 10,
      draft: {
        payerConsumes: true,
        mode: "equal",
        friendIds: ["guest:1", "guest:2"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [
          { id: "guest:1", name: "Sofi" },
          { id: "guest:2", name: "Mati" },
        ],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.split.payerAmount).toBe(3.34);
    expect(result.split.guests?.map((guest) => guest.amount)).toEqual([3.33, 3.33]);
  });

  it("rejects a guest without a name or two with the same name", () => {
    const noName = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "equal",
        friendIds: ["guest:1"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [],
      },
    });
    expect(noName).toEqual({ ok: false, error: "Cada invitado necesita un nombre." });

    const twice = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "equal",
        friendIds: ["guest:1", "guest:2"],
        payerAmount: 0,
        friendAmounts: [],
        guests: [
          { id: "guest:1", name: "Lu" },
          { id: "guest:2", name: "lu" },
        ],
      },
    });
    expect(twice.ok).toBe(false);
  });

  it("compares guest amounts when checking for changes", () => {
    const result = resolveSplitDraft({
      ...base,
      draft: {
        payerConsumes: true,
        mode: "custom",
        friendIds: ["guest:a"],
        payerAmount: 60,
        friendAmounts: [{ userId: "guest:a", amount: 40 }],
        guests: [{ id: "guest:a", name: "Lu" }],
      },
    });
    if (!result.ok) throw new Error(result.error);
    const current = {
      totalAmount: 100,
      currency: "BOB" as const,
      payerConsumes: true,
      payerAmount: 60,
      participants: [],
      guests: [{ name: "Lu", amount: 40 }],
    };
    expect(sameSplitAmounts(current, result.split)).toBe(true);
    expect(
      sameSplitAmounts({ ...current, guests: [{ name: "Lu", amount: 30 }] }, result.split),
    ).toBe(false);
  });
});

describe("itemized split with guests", () => {
  it("keeps guest ids in parts and claims so the server can store them apart", async () => {
    const { buildItemizedPayload } = await import("./itemizedPayload");
    const { itemizedDraftSchema } = await import("../schemas/splitSchema");
    // zod valida uuid de verdad (versión y variante), como los de Supabase.
    const FRIEND = "3f2b8c1e-7a4d-4e9b-9c2a-1b2c3d4e5f60";
    const draft = {
      payerId: "me" as const,
      participantIds: ["me", FRIEND, "guest:s1"],
      lines: [
        {
          id: "pique",
          name: "Pique",
          quantity: 1,
          unitPriceCents: 6000,
          totalCents: 6000,
          source: "manual" as const,
          claims: [
            { participantId: "me", weight: 1 },
            { participantId: "guest:s1", weight: 1 },
          ],
        },
        {
          id: "cerveza",
          name: "Cerveza",
          quantity: 1,
          unitPriceCents: 2000,
          totalCents: 2000,
          source: "manual" as const,
          claims: [{ participantId: FRIEND, weight: 1 }],
        },
      ],
      adjustments: [],
      guests: [{ id: "guest:s1", name: "Sofi" }],
    };
    expect(itemizedDraftSchema.safeParse(draft).success).toBe(true);
    const result = buildItemizedPayload(draft);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.participants).toEqual([
      { user_id: FRIEND, amount: 20 },
      { user_id: "guest:s1", amount: 30 },
    ]);
    expect(result.data.items[0]?.claims).toContainEqual({ user_id: "guest:s1", weight: 1 });
  });
});
