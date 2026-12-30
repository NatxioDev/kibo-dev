import type { ItemizedAdjustment } from "./itemizedSplit";
import { lineTotalCents } from "./itemizedSplit";
import type { ItemizedDraft, TicketLine } from "./itemizedPayload";

/** Quien pagó, en el borrador del cliente. El servidor lo cambia por su id. */
export const PAYER_ID = "me";

export type TicketLineInput = {
  id: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  source: "manual" | "photo";
  /**
   * Varias unidades que se comparten entre algunas personas (2 jarras entre
   * 3): cada persona marcada pone una parte igual, sin contar unidades.
   */
  shared?: boolean;
};

/** lineId -> personId -> unidades (o 1 si la línea no se cuenta por unidades). */
export type ClaimMap = Record<string, Record<string, number>>;

export type TipChoice =
  | { kind: "none" }
  | { kind: "percent"; basisPoints: number; split: "proportional" | "equal" }
  | { kind: "fixed"; cents: number; split: "proportional" | "equal" };

/** Una línea se reparte por unidades cuando su cantidad es un entero mayor que 1. */
export function countsUnits(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity > 1;
}

/** Se asigna por unidades salvo que se haya elegido compartirla entre algunos. */
export function assignsUnits(line: Pick<TicketLineInput, "quantity" | "shared">): boolean {
  return countsUnits(line.quantity) && !line.shared;
}

export function unitsClaimed(claims: Record<string, number> | undefined): number {
  return Object.values(claims ?? {}).reduce((acc, units) => acc + units, 0);
}

/**
 * Pesos del motor para una línea. Sin asignaciones, la línea es de todos.
 * Con unidades sin asignar (2 de 6 cervezas), esas unidades se reparten entre
 * todos: cada uno suma `restantes` y cada dueño `unidades × personas`, así que
 * todo sigue en enteros.
 */
export function lineWeights(
  line: TicketLineInput,
  claims: Record<string, number> | undefined,
  people: string[],
): { participantId: string; weight: number }[] {
  const owned = Object.entries(claims ?? {}).filter(([id, units]) => units > 0 && people.includes(id));
  if (owned.length === 0) return [];

  if (!assignsUnits(line)) {
    return owned.map(([participantId]) => ({ participantId, weight: 1 }));
  }

  const claimed = owned.reduce((acc, [, units]) => acc + units, 0);
  // Si marcaron más unidades que las que hay (desde el link), cada uno pone
  // en proporción a lo que marcó.
  const remaining = Math.max(line.quantity - claimed, 0);
  if (remaining === 0) {
    return owned.map(([participantId, units]) => ({ participantId, weight: units }));
  }

  const n = people.length;
  return people.map((participantId) => {
    const units = owned.find(([id]) => id === participantId)?.[1] ?? 0;
    return { participantId, weight: units * n + remaining };
  });
}

export function ticketLines(lines: TicketLineInput[], claims: ClaimMap, people: string[]): TicketLine[] {
  return lines.map((line) => ({
    id: line.id,
    name: line.name,
    quantity: line.quantity,
    unitPriceCents: line.unitPriceCents,
    totalCents: lineTotalCents(line.quantity, line.unitPriceCents),
    source: line.source,
    claims: lineWeights(line, claims[line.id], people),
  }));
}

export function tipAdjustments(tip: TipChoice): ItemizedAdjustment[] {
  if (tip.kind === "none") return [];
  if (tip.kind === "percent") {
    if (tip.basisPoints <= 0) return [];
    return [{ id: "tip", kind: "tip", mode: "percent", value: tip.basisPoints, split: tip.split }];
  }
  if (tip.cents <= 0) return [];
  return [{ id: "tip", kind: "tip", mode: "fixed", value: tip.cents, split: tip.split }];
}

/**
 * Cargos del ticket que no son propina (cubierto, IVA aparte, descuentos), en
 * neto: positivo suma un cargo proporcional, negativo un descuento proporcional.
 */
export function otherChargesAdjustments(netCents: number): ItemizedAdjustment[] {
  if (netCents > 0) {
    return [{ id: "charges", kind: "other", mode: "fixed", value: netCents, split: "proportional" }];
  }
  if (netCents < 0) {
    return [{ id: "charges", kind: "discount", mode: "fixed", value: -netCents, split: "proportional" }];
  }
  return [];
}

export function toItemizedDraft(input: {
  lines: TicketLineInput[];
  claims: ClaimMap;
  friendIds: string[];
  tip: TipChoice;
  otherChargesCents?: number;
}): ItemizedDraft {
  const people = [PAYER_ID, ...input.friendIds];
  return {
    payerId: PAYER_ID,
    participantIds: people,
    lines: ticketLines(input.lines, input.claims, people),
    adjustments: [
      ...tipAdjustments(input.tip),
      ...otherChargesAdjustments(input.otherChargesCents ?? 0),
    ],
  };
}

/** Al pasar una línea a "compartida", cada persona que tenía unidades queda marcada una vez. */
export function sharedOwners(owners: Record<string, number> | undefined): Record<string, number> {
  return Object.fromEntries(
    Object.entries(owners ?? {})
      .filter(([, units]) => units > 0)
      .map(([id]) => [id, 1]),
  );
}

/**
 * Las marcas del link piden compartir la línea cuando entre todos marcaron
 * más unidades de las que hay y cada uno marcó una sola (2 jarras, 3 marcas).
 */
export function marksAskToShare(quantity: number, owners: Record<string, number> | undefined): boolean {
  if (!countsUnits(quantity)) return false;
  const units = Object.values(owners ?? {}).filter((value) => value > 0);
  const total = units.reduce((acc, value) => acc + value, 0);
  return total > quantity && units.every((value) => value === 1);
}
