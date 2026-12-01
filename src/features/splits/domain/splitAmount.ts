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
