import type { ServiceResult } from "@/core/domain/ServiceResult";
import {
  computeItemizedSplit,
  type AdjustmentKind,
  type AdjustmentSplit,
  type ItemClaim,
  type ItemizedAdjustment,
  type ItemizedSplitResult,
} from "./itemizedSplit";
import type { DraftGuest } from "./guests";
import { fromCents } from "./splitAmount";

/** Una línea del ticket tal como la edita la persona. */
export type TicketLine = {
  id: string;
  name: string;
  /** Puede tener decimales (por ejemplo kilos). */
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  source: "manual" | "photo";
  claims: ItemClaim[];
};

export type ItemizedDraft = {
  payerId: string;
  participantIds: string[];
  lines: TicketLine[];
  adjustments: ItemizedAdjustment[];
  /** Invitados sin cuenta (KIBO-182). Sus ids ("guest:...") van en participantIds. */
  guests?: DraftGuest[];
  /** Link para que cada uno marque lo suyo (KIBO-183); se cierra al guardar. */
  claimSessionId?: string;
};

/** Lo que recibe la función create_itemized_shared_expense, además de fecha, comercio, etc. */
export type ItemizedSharePayload = {
  totalAmount: number;
  payerConsumes: boolean;
  payerAmount: number;
  participants: { user_id: string; amount: number }[];
  items: {
    name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    source: "manual" | "photo";
    claims: { user_id: string; weight: number }[];
  }[];
  adjustments: {
    kind: AdjustmentKind;
    is_percent: boolean;
    value: number;
    split: AdjustmentSplit;
    applies_to: string[] | null;
    amount: number;
  }[];
  breakdown: ItemizedSplitResult;
};

/**
 * Pasa el borrador por el motor y arma el pedido a la base. Las personas que
 * quedan en 0 salen del gasto, salvo que tengan algo asignado.
 */
export function buildItemizedPayload(
  draft: ItemizedDraft,
): ServiceResult<ItemizedSharePayload> {
  const result = computeItemizedSplit({
    payerId: draft.payerId,
    participantIds: draft.participantIds,
    lines: draft.lines.map((line) => ({
      id: line.id,
      totalCents: line.totalCents,
      claims: line.claims,
    })),
    adjustments: draft.adjustments,
  });
  if (!result.success) return result;

  const breakdown = result.data;
  const byId = new Map(breakdown.participants.map((p) => [p.participantId, p]));
  const payer = byId.get(draft.payerId);
  if (!payer) return { success: false, error: "Quien pagó tiene que estar en el reparto." };

  const others = breakdown.participants.filter(
    (p) => p.participantId !== draft.payerId && p.totalCents > 0,
  );
  if (others.length === 0) {
    return { success: false, error: "Asigna algo a al menos una persona además de ti." };
  }

  const inExpense = new Set([draft.payerId, ...others.map((p) => p.participantId)]);
  for (const line of draft.lines) {
    for (const claim of line.claims) {
      if (!inExpense.has(claim.participantId)) {
        return { success: false, error: "Alguien con productos asignados quedó en 0. Revisa los ajustes." };
      }
    }
  }

  const name = (raw: string) => raw.trim();
  for (const line of draft.lines) {
    const clean = name(line.name);
    if (clean.length === 0 || clean.length > 80) {
      return { success: false, error: "Cada producto necesita un nombre de hasta 80 caracteres." };
    }
  }

  return {
    success: true,
    data: {
      totalAmount: fromCents(breakdown.totalCents),
      payerConsumes: payer.totalCents > 0,
      payerAmount: fromCents(payer.totalCents),
      participants: others.map((p) => ({
        user_id: p.participantId,
        amount: fromCents(p.totalCents),
      })),
      items: draft.lines.map((line) => ({
        name: name(line.name),
        quantity: line.quantity,
        unit_price: fromCents(line.unitPriceCents),
        line_total: fromCents(line.totalCents),
        source: line.source,
        claims: line.claims.map((c) => ({ user_id: c.participantId, weight: c.weight })),
      })),
      adjustments: draft.adjustments.map((adj) => {
        const total = breakdown.adjustmentsCents.find((a) => a.id === adj.id);
        return {
          kind: adj.kind,
          is_percent: adj.mode === "percent",
          value: adj.value,
          split: adj.split,
          applies_to: adj.appliesTo && adj.appliesTo.length > 0 ? adj.appliesTo : null,
          amount: fromCents(total?.amountCents ?? 0),
        };
      }),
      breakdown,
    },
  };
}
