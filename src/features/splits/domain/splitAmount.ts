const FACTOR = 100;

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(Number((amount * FACTOR).toPrecision(15)));
}

export function fromCents(cents: number): number {
  return cents / FACTOR;
}

export type EqualSplit = {
  payerCents: number;
  friendCents: number[];
};

/** Remainder cents stay with the payer, even when the payer is not consuming. */
export function splitEqual(
  totalAmount: number,
  friendCount: number,
  payerConsumes: boolean,
): EqualSplit {
  if (friendCount < 1) {
    throw new Error("Elige al menos un amigo.");
  }

  const totalCents = toCents(totalAmount);
  const slots = payerConsumes ? friendCount + 1 : friendCount;
  const base = Math.floor(totalCents / slots);
  const remainder = totalCents - base * slots;

  return {
    payerCents: payerConsumes ? base + remainder : remainder,
    friendCents: Array.from({ length: friendCount }, () => base),
  };
}

/** Lo que falta (positivo) o sobra (negativo) para cuadrar el total, en centavos. */
export function sharesRemainingCents(
  totalAmount: number,
  payerAmount: number,
  friendAmounts: number[],
): number {
  return (
    toCents(totalAmount) -
    toCents(payerAmount) -
    friendAmounts.reduce((acc, amount) => acc + toCents(amount), 0)
  );
}

export function sharesMatchTotal(
  totalAmount: number,
  payerAmount: number,
  friendAmounts: number[],
): boolean {
  if (toCents(totalAmount) <= 0) return false;
  return sharesRemainingCents(totalAmount, payerAmount, friendAmounts) === 0;
}

/** Reparte lo que falta en partes iguales; el centavo sobrante va al primero. */
export function distributeRemainder(
  remainingCents: number,
  slots: number,
): number[] {
  if (slots <= 0) return [];
  if (remainingCents <= 0) return Array.from({ length: slots }, () => 0);
  const base = Math.floor(remainingCents / slots);
  const cents = Array.from({ length: slots }, () => base);
  cents[0] += remainingCents - base * slots;
  return cents;
}

/** Un reparto completo en porcentaje: 100 % expresado en centésimas de punto. */
export const FULL_BASIS_POINTS = 10000;

/** Porcentaje (33.5) a centésimas de punto (3350). */
export function toBasisPoints(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.round(Number((percent * 100).toPrecision(15)));
}

/** Lo que falta (positivo) o sobra (negativo) para llegar a 100 %, en centésimas de punto. */
export function percentRemainingBasisPoints(percents: number[]): number {
  return (
    FULL_BASIS_POINTS -
    percents.reduce((acc, percent) => acc + toBasisPoints(percent), 0)
  );
}

/**
 * Pasa porcentajes a centavos. Si suman 100 %, los centavos que sobran van a la
 * primera parte, así la suma da el total exacto.
 */
export function splitByPercent(totalAmount: number, percents: number[]): number[] {
  const totalCents = toCents(totalAmount);
  const points = percents.map(toBasisPoints);
  const cents = points.map((bp) =>
    bp > 0 ? Math.floor((totalCents * bp) / FULL_BASIS_POINTS) : 0,
  );
  const complete =
    points.length > 0 &&
    points.every((bp) => bp >= 0) &&
    points.reduce((acc, bp) => acc + bp, 0) === FULL_BASIS_POINTS;
  if (complete && totalCents > 0) {
    cents[0] += totalCents - cents.reduce((acc, value) => acc + value, 0);
  }
  return cents;
}

/** Porcentajes iguales que suman 100 %; la centésima que sobra va a la primera parte. */
export function equalPercents(slots: number): number[] {
  return distributeRemainder(FULL_BASIS_POINTS, slots).map((bp) => bp / 100);
}
