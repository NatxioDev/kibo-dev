import type { ServiceResult } from "@/core/domain/ServiceResult";
import {
  computeItemizedSplit,
  type AdjustmentKind,
  type AdjustmentSplit,
  type ItemClaim,
  type ItemizedAdjustment,
  type ItemizedSplitResult,
} from "./itemizedSplit";
import {
  dependentOwners,
  foldDependentCents,
  responsibleFor,
  type ResolvedDependent,
} from "./dependents";
import { isGuestId, type DraftGuest } from "./guests";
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
  /** Niños a cargo: su parte ya está sumada a la de su adulto en participants. */
  dependents: ResolvedDependent[];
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

  // Niños a cargo: su parte se suma a la del adulto que paga por ellos.
  const deps = dependentOwners(draft.guests, draft.participantIds, draft.payerId);
  if (!deps.ok) return { success: false, error: deps.error };
  const kids = deps.owners;
  const totals = foldDependentCents(
    new Map(breakdown.participants.map((p) => [p.participantId, p.totalCents])),
    kids,
  );

  if (!breakdown.participants.some((p) => p.participantId === draft.payerId)) {
    return { success: false, error: "Quien pagó tiene que estar en el reparto." };
  }
  const payerCents = totals.get(draft.payerId) ?? 0;

  const others = draft.participantIds
    .filter((id) => id !== draft.payerId && !kids.has(id))
    .map((id) => ({ participantId: id, totalCents: totals.get(id) ?? 0 }))
    .filter((p) => p.totalCents > 0);
  if (others.length === 0) {
    return { success: false, error: "Asigna algo a al menos una persona además de ti." };
  }

  const kidCents = new Map(breakdown.participants.map((p) => [p.participantId, p.totalCents]));
  const inExpense = new Set([
    draft.payerId,
    ...others.map((p) => p.participantId),
    ...[...kids.keys()].filter((kid) => (kidCents.get(kid) ?? 0) > 0),
  ]);
  for (const line of draft.lines) {
    for (const claim of line.claims) {
      if (!inExpense.has(claim.participantId)) {
        return { success: false, error: "Alguien con productos asignados quedó en 0. Revisa los ajustes." };
      }
    }
  }

  const savedGuestIds = others.map((p) => p.participantId).filter(isGuestId);
  const guestNames = new Map((draft.guests ?? []).map((guest) => [guest.id, guest.name.trim()]));
  const dependents: ResolvedDependent[] = [];
  for (const [kid, owner] of kids) {
    const cents = kidCents.get(kid) ?? 0;
    if (cents <= 0) continue;
    const kidName = guestNames.get(kid) ?? "";
    const responsible = responsibleFor(owner, draft.payerId, savedGuestIds);
    if (!responsible) return { success: false, error: `Elige quién paga por ${kidName || "el niño"}.` };
    dependents.push({
      name: kidName,
      amount: fromCents(cents),
      responsible,
      claims: draft.lines.flatMap((line, itemIndex) =>
        line.claims
          .filter((claim) => claim.participantId === kid)
          .map((claim) => ({ itemIndex, weight: claim.weight })),
      ),
    });
  }
  /** En los ajustes, un niño cuenta como su adulto. */
  const asAdult = (id: string) => kids.get(id) ?? id;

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
      payerConsumes: payerCents > 0,
      payerAmount: fromCents(payerCents),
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
        claims: line.claims
          .filter((c) => !kids.has(c.participantId))
          .map((c) => ({ user_id: c.participantId, weight: c.weight })),
      })),
      adjustments: draft.adjustments.map((adj) => {
        const total = breakdown.adjustmentsCents.find((a) => a.id === adj.id);
        return {
          kind: adj.kind,
          is_percent: adj.mode === "percent",
          value: adj.value,
          split: adj.split,
          applies_to:
            adj.appliesTo && adj.appliesTo.length > 0
              ? [...new Set(adj.appliesTo.map(asAdult))]
              : null,
          amount: fromCents(total?.amountCents ?? 0),
        };
      }),
      breakdown,
      dependents,
    },
  };
}
