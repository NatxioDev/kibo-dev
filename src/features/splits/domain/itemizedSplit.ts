import type { ServiceResult } from "@/core/domain/ServiceResult";
import { FULL_BASIS_POINTS } from "./splitAmount";

/**
 * Motor de reparto por productos (KIBO-115, KIBO-117).
 *
 * Todo se calcula en centavos enteros. Cada línea y cada ajuste se reparte por
 * separado con el método del mayor resto, así la suma por persona da siempre el
 * total exacto. Los empates se resuelven primero a favor de quien pagó y después
 * por id, de modo que el resultado no depende del orden en que se dibujan las
 * líneas ni las personas.
 *
 * No depende de React, Supabase ni del proveedor de IA.
 */

export type ItemClaim = {
  participantId: string;
  /** Unidades o peso relativo; entero mayor que 0. */
  weight: number;
};

export type ItemizedLine = {
  id: string;
  /** Total de la línea en centavos (cantidad por precio unitario ya resuelto). */
  totalCents: number;
  /** Sin claims, la línea se reparte entre todas las personas. */
  claims: ItemClaim[];
};

export type AdjustmentKind =
  | "tip"
  | "service"
  | "cover"
  | "discount"
  | "tax"
  | "other";

export type AdjustmentSplit = "proportional" | "equal" | "per_person";

export type ItemizedAdjustment = {
  id: string;
  kind: AdjustmentKind;
  /**
   * percent: `value` en centésimas de punto sobre el subtotal (1000 = 10 %).
   * fixed: `value` en centavos. Con `per_person`, es el monto por cabeza.
   */
  mode: "percent" | "fixed";
  value: number;
  split: AdjustmentSplit;
  /** Personas a las que aplica; vacío o ausente = todas. */
  appliesTo?: string[];
};

export type ItemizedSplitInput = {
  payerId: string;
  participantIds: string[];
  lines: ItemizedLine[];
  adjustments?: ItemizedAdjustment[];
};

export type ParticipantBreakdown = {
  participantId: string;
  /** Lo que consumió de los productos. */
  consumedCents: number;
  /** Propina, cubierto, descuentos y cargos que le tocan (puede ser negativo). */
  adjustmentsCents: number;
  /** Importe final de esa persona. */
  totalCents: number;
};

export type ItemizedSplitResult = {
  subtotalCents: number;
  adjustmentsCents: { id: string; amountCents: number }[];
  totalCents: number;
  participants: ParticipantBreakdown[];
};

export const MAX_ITEMIZED_PARTICIPANTS = 30;

/** Lo que cuesta una línea: cantidad (puede tener decimales, p. ej. kilos) por precio unitario. */
export function lineTotalCents(quantity: number, unitPriceCents: number): number {
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPriceCents)) return 0;
  return Math.round(Number((quantity * unitPriceCents).toPrecision(15)));
}

/** Diferencia entre lo impreso en el ticket y la suma calculada (positivo = falta). */
export function ticketDifferenceCents(
  printedTotalCents: number,
  computedTotalCents: number,
): number {
  return printedTotalCents - computedTotalCents;
}

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

/**
 * Reparte `amount` centavos (>= 0) según pesos enteros, con el mayor resto.
 * Devuelve un mapa id -> centavos que suma exactamente `amount`.
 */
export function allocateByWeights(
  amount: number,
  weights: { id: string; weight: number }[],
  payerId: string,
): Map<string, number> {
  const result = new Map<string, number>();
  const totalWeight = weights.reduce((acc, w) => acc + w.weight, 0);
  if (weights.length === 0 || totalWeight <= 0) return result;

  // Enteros: centavos por pesos chicos quedan muy por debajo de 2^53.
  let assigned = 0;
  const rests: { id: string; rest: number }[] = [];

  for (const { id, weight } of weights) {
    const numerator = amount * weight;
    const base = Math.floor(numerator / totalWeight);
    result.set(id, (result.get(id) ?? 0) + base);
    assigned += base;
    rests.push({ id, rest: numerator - base * totalWeight });
  }

  let left = amount - assigned;
  rests.sort((a, b) => {
    if (a.rest !== b.rest) return b.rest - a.rest;
    if (a.id === payerId) return -1;
    if (b.id === payerId) return 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  for (const { id } of rests) {
    if (left <= 0) break;
    result.set(id, (result.get(id) ?? 0) + 1);
    left -= 1;
  }
  return result;
}

/** Monto de un porcentaje sobre una base, redondeado al centavo (mitad hacia arriba). */
export function percentOf(baseCents: number, basisPoints: number): number {
  const numerator = baseCents * basisPoints;
  const quotient = Math.floor(numerator / FULL_BASIS_POINTS);
  const rest = numerator - quotient * FULL_BASIS_POINTS;
  return rest * 2 >= FULL_BASIS_POINTS ? quotient + 1 : quotient;
}

function fail(error: string): ServiceResult<ItemizedSplitResult> {
  return { success: false, error };
}

export function computeItemizedSplit(
  input: ItemizedSplitInput,
): ServiceResult<ItemizedSplitResult> {
  const { payerId, participantIds, lines } = input;
  const adjustments = input.adjustments ?? [];

  if (participantIds.length === 0) return fail("Agrega al menos una persona.");
  if (participantIds.length > MAX_ITEMIZED_PARTICIPANTS) {
    return fail(`Puedes repartir entre ${MAX_ITEMIZED_PARTICIPANTS} personas como máximo.`);
  }
  const people = new Set(participantIds);
  if (people.size !== participantIds.length) {
    return fail("Hay una persona repetida en el reparto.");
  }
  if (!people.has(payerId)) return fail("Quien pagó tiene que estar en el reparto.");
  if (lines.length === 0) return fail("Agrega al menos un producto.");

  const lineIds = new Set<string>();
  for (const line of lines) {
    if (lineIds.has(line.id)) return fail("Hay un producto repetido.");
    lineIds.add(line.id);
    if (!isPositiveInt(line.totalCents)) {
      return fail("Cada producto tiene que tener un precio mayor a 0.");
    }
    const claimed = new Set<string>();
    for (const claim of line.claims) {
      if (!people.has(claim.participantId)) {
        return fail("Un producto está asignado a alguien que no está en el reparto.");
      }
      if (claimed.has(claim.participantId)) {
        return fail("Una persona aparece dos veces en el mismo producto.");
      }
      claimed.add(claim.participantId);
      if (!isPositiveInt(claim.weight)) {
        return fail("Las unidades de cada persona tienen que ser un número entero mayor a 0.");
      }
    }
  }

  const consumed = new Map<string, number>(participantIds.map((id) => [id, 0]));
  for (const line of lines) {
    const weights =
      line.claims.length > 0
        ? line.claims.map((c) => ({ id: c.participantId, weight: c.weight }))
        : participantIds.map((id) => ({ id, weight: 1 }));
    for (const [id, cents] of allocateByWeights(line.totalCents, weights, payerId)) {
      consumed.set(id, (consumed.get(id) ?? 0) + cents);
    }
  }
  const subtotalCents = lines.reduce((acc, line) => acc + line.totalCents, 0);

  const extra = new Map<string, number>(participantIds.map((id) => [id, 0]));
  const adjustmentTotals: { id: string; amountCents: number }[] = [];

  for (const adj of adjustments) {
    const targets =
      adj.appliesTo && adj.appliesTo.length > 0 ? adj.appliesTo : participantIds;
    if (targets.some((id) => !people.has(id))) {
      return fail("Un ajuste aplica a alguien que no está en el reparto.");
    }
    if (new Set(targets).size !== targets.length) {
      return fail("Un ajuste repite a una persona.");
    }
    if (!Number.isInteger(adj.value) || adj.value < 0) {
      return fail("Los montos y porcentajes de los ajustes no pueden ser negativos.");
    }
    if (adj.mode === "percent" && adj.split === "per_person") {
      return fail("El monto por persona tiene que ser un monto fijo.");
    }
    if (adj.mode === "percent" && adj.value > FULL_BASIS_POINTS) {
      return fail("Un porcentaje no puede pasar del 100 %.");
    }

    let magnitude: number;
    if (adj.split === "per_person") {
      magnitude = adj.value * targets.length;
    } else if (adj.mode === "percent") {
      const base = targets.reduce((acc, id) => acc + (consumed.get(id) ?? 0), 0);
      magnitude = percentOf(base, adj.value);
    } else {
      magnitude = adj.value;
    }
    const sign = adj.kind === "discount" ? -1 : 1;

    let allocation: Map<string, number>;
    if (adj.split === "per_person") {
      allocation = new Map(targets.map((id) => [id, adj.value]));
    } else if (adj.split === "equal") {
      allocation = allocateByWeights(
        magnitude,
        targets.map((id) => ({ id, weight: 1 })),
        payerId,
      );
    } else {
      const weights = targets
        .map((id) => ({ id, weight: consumed.get(id) ?? 0 }))
        .filter((w) => w.weight > 0);
      if (magnitude > 0 && weights.length === 0) {
        return fail("Un ajuste proporcional necesita que alguien haya consumido algo.");
      }
      allocation = allocateByWeights(magnitude, weights, payerId);
    }

    for (const [id, cents] of allocation) {
      extra.set(id, (extra.get(id) ?? 0) + sign * cents);
    }
    adjustmentTotals.push({ id: adj.id, amountCents: sign * magnitude });
  }

  const participants: ParticipantBreakdown[] = participantIds.map((id) => {
    const consumedCents = consumed.get(id) ?? 0;
    const adjustmentsCents = extra.get(id) ?? 0;
    return {
      participantId: id,
      consumedCents,
      adjustmentsCents,
      totalCents: consumedCents + adjustmentsCents,
    };
  });

  if (participants.some((p) => p.totalCents < 0)) {
    return fail("Un descuento deja a alguien con un monto negativo. Revisa los ajustes.");
  }
  const totalCents =
    subtotalCents + adjustmentTotals.reduce((acc, a) => acc + a.amountCents, 0);
  if (totalCents <= 0) return fail("El total tiene que ser mayor a 0.");

  return {
    success: true,
    data: { subtotalCents, adjustmentsCents: adjustmentTotals, totalCents, participants },
  };
}
