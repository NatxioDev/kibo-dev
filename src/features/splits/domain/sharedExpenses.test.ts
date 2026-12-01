import { describe, expect, it } from "vitest";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import {
  buildPendingPayments,
  buildSharedExpenseSummaries,
  type RawSettlement,
  type RawSharedExpense,
} from "./sharedExpenses";

const ME = "00000000-0000-0000-0000-000000000001";
const ANA = "00000000-0000-0000-0000-000000000002";
const BETO = "00000000-0000-0000-0000-000000000003";

function profile(id: string, displayName: string): FriendProfile {
  return { id, username: null, display_name: displayName, avatar_url: null };
}

const PROFILES: Record<string, FriendProfile> = {
  [ME]: profile(ME, "Yo"),
  [ANA]: profile(ANA, "Ana"),
  [BETO]: profile(BETO, "Beto"),
};

function settlement(overrides: Partial<RawSettlement> = {}): RawSettlement {
  return {
    id: "s1",
    debtorId: ANA,
    creditorId: ME,
    amount: 50,
    currency: "BOB",
    createdAt: "2026-10-19T12:00:00+00:00",
    ...overrides,
  };
}

describe("buildPendingPayments", () => {
  it("marca como acrecedor al que tiene que confirmar", () => {
    const [payment] = buildPendingPayments([settlement()], ME, PROFILES);

    expect(payment.role).toBe("creditor");
    expect(payment.counterparty.display_name).toBe("Ana");
    expect(payment.amount).toBe(50);
  });

  it("marca como deudor al que está esperando la confirmación del otro", () => {
    const [payment] = buildPendingPayments(
      [settlement({ debtorId: ME, creditorId: ANA })],
      ME,
      PROFILES,
    );

    expect(payment.role).toBe("debtor");
    expect(payment.counterparty.display_name).toBe("Ana");
  });

  it("cae a un perfil vacío si la contraparte no tiene perfil", () => {
    const [payment] = buildPendingPayments(
      [settlement({ debtorId: "desconocido" })],
      ME,
      PROFILES,
    );

    expect(payment.counterparty.id).toBe("desconocido");
    expect(payment.counterparty.display_name).toBeNull();
  });
});

function expense(overrides: Partial<RawSharedExpense> = {}): RawSharedExpense {
  return {
    id: "e1",
    payerId: ME,
    totalAmount: 100,
    currency: "BOB",
    date: "2026-10-19",
    merchant: "Cena",
    description: null,
    status: "active",
    shares: [
      { userId: ME, amount: 40, status: "classified", consumes: true },
      { userId: ANA, amount: 30, status: "pending", consumes: true },
      { userId: BETO, amount: 30, status: "pending", consumes: true },
    ],
    ...overrides,
  };
}

describe("buildSharedExpenseSummaries", () => {
  it("resume el gasto del pagador con su parte y las contrapartes", () => {
    const [summary] = buildSharedExpenseSummaries([expense()], ME, PROFILES);

    expect(summary.isPayer).toBe(true);
    expect(summary.myAmount).toBe(40);
    expect(summary.myConsumes).toBe(true);
    expect(summary.myShareStatus).toBe("classified");
    expect(summary.counterparties.map((p) => p.display_name)).toEqual(["Ana", "Beto"]);
  });

  it("resume el gasto de un participante con su parte", () => {
    const [summary] = buildSharedExpenseSummaries([expense()], ANA, PROFILES);

    expect(summary.isPayer).toBe(false);
    expect(summary.myAmount).toBe(30);
    expect(summary.myShareStatus).toBe("pending");
  });

  it("marca que el pagador no consumió cuando su parte no cuenta", () => {
    const [summary] = buildSharedExpenseSummaries(
      [
        expense({
          shares: [
            { userId: ME, amount: 0, status: "classified", consumes: false },
            { userId: ANA, amount: 50, status: "pending", consumes: true },
            { userId: BETO, amount: 50, status: "pending", consumes: true },
          ],
        }),
      ],
      ME,
      PROFILES,
    );

    expect(summary.myConsumes).toBe(false);
    expect(summary.myAmount).toBe(0);
  });

  it("no lista un gasto activo del que sacaron al usuario del reparto", () => {
    const summaries = buildSharedExpenseSummaries(
      [
        expense({
          shares: [
            // la parte vieja quedó anulada al editar el reparto
            { userId: ANA, amount: 50, status: "voided", consumes: true },
            { userId: ME, amount: 50, status: "classified", consumes: true },
            { userId: BETO, amount: 50, status: "pending", consumes: true },
          ],
        }),
      ],
      ANA,
      PROFILES,
    );

    expect(summaries).toHaveLength(0);
  });

  it("no muestra a los participantes que se sacaron del reparto", () => {
    const [summary] = buildSharedExpenseSummaries(
      [
        expense({
          shares: [
            { userId: ME, amount: 50, status: "classified", consumes: true },
            { userId: ANA, amount: 50, status: "voided", consumes: true },
            { userId: BETO, amount: 50, status: "pending", consumes: true },
          ],
        }),
      ],
      ME,
      PROFILES,
    );

    expect(summary.counterparties.map((p) => p.display_name)).toEqual(["Beto"]);
  });

  it("mantiene el gasto anulado y muestra con quién se hizo", () => {
    const [summary] = buildSharedExpenseSummaries(
      [
        expense({
          status: "voided",
          shares: [
            { userId: ME, amount: 50, status: "voided", consumes: true },
            { userId: ANA, amount: 50, status: "voided", consumes: true },
          ],
        }),
      ],
      ME,
      PROFILES,
    );

    expect(summary.status).toBe("voided");
    expect(summary.myShareStatus).toBe("voided");
    expect(summary.counterparties.map((p) => p.display_name)).toEqual(["Ana"]);
  });

  it("marca la parte en revisión", () => {
    const [summary] = buildSharedExpenseSummaries(
      [
        expense({
          shares: [
            { userId: ME, amount: 50, status: "classified", consumes: true },
            { userId: ANA, amount: 50, status: "disputed", consumes: true },
          ],
        }),
      ],
      ANA,
      PROFILES,
    );

    expect(summary.myShareStatus).toBe("disputed");
  });
});
