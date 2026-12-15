import {
  fromCents,
  percentRemainingBasisPoints,
  sharesRemainingCents,
  splitByPercent,
  splitEqual,
  toCents,
} from "@/features/splits/domain/splitAmount";

export type SplitFormMode = "equal" | "percent" | "custom";

export type SplitPreviewInput = {
  totalAmount: number;
  mode: SplitFormMode;
  payerConsumes: boolean;
  friendIds: string[];
  payerAmount: string;
  friendAmounts: Record<string, string>;
  payerPercent: string;
  friendPercents: Record<string, string>;
};

export type SplitPreview = {
  payerCents: number;
  friends: { id: string; cents: number }[];
  /** Lo que los amigos te deben en total. */
  owedCents: number;
  /** Solo en Montos: lo que falta (positivo) o sobra (negativo) para el total. */
  remainingCents: number;
  /** Solo en Porcentaje: lo que falta (positivo) o sobra (negativo) para 100 %. */
  remainingBasisPoints: number;
};

/** Lee lo escrito en un campo ("33,5" o "33.5"); vacío o inválido es 0. */
export function parseDecimalInput(value: string | undefined): number {
  const parsed = Number((value ?? "").trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Deja solo dígitos y un separador decimal con hasta 2 decimales. */
export function sanitizePercentInput(value: string): string {
  const cleaned = value.replace(/[^\d.,]/g, "");
  const match = cleaned.match(/^(\d{0,3})(?:([.,])(\d{0,2}))?/);
  if (!match) return "";
  const [, whole, separator, decimals] = match;
  return separator ? `${whole}${separator}${decimals ?? ""}` : whole;
}

/** 33.34 → "33,34"; 50 → "50". */
export function formatPercentInput(percent: number): string {
  const rounded = Math.round(percent * 100) / 100;
  return String(rounded).replace(".", ",");
}

export function previewSplit(input: SplitPreviewInput): SplitPreview {
  const friendIds = input.friendIds;
  const empty: SplitPreview = {
    payerCents: 0,
    friends: friendIds.map((id) => ({ id, cents: 0 })),
    owedCents: 0,
    remainingCents: 0,
    remainingBasisPoints: 0,
  };
  const hasTotal = Number.isFinite(input.totalAmount) && input.totalAmount > 0;

  if (input.mode === "equal") {
    if (!hasTotal || friendIds.length === 0) return empty;
    const split = splitEqual(input.totalAmount, friendIds.length, input.payerConsumes);
    return withOwed({
      ...empty,
      payerCents: split.payerCents,
      friends: friendIds.map((id, index) => ({ id, cents: split.friendCents[index] ?? 0 })),
    });
  }

  if (input.mode === "percent") {
    const percents = [
      ...(input.payerConsumes ? [parseDecimalInput(input.payerPercent)] : []),
      ...friendIds.map((id) => parseDecimalInput(input.friendPercents[id])),
    ];
    const remainingBasisPoints =
      friendIds.length === 0 ? 0 : percentRemainingBasisPoints(percents);
    if (!hasTotal || friendIds.length === 0) {
      return { ...empty, remainingBasisPoints };
    }
    const cents = splitByPercent(input.totalAmount, percents);
    const offset = input.payerConsumes ? 1 : 0;
    return withOwed({
      ...empty,
      payerCents: input.payerConsumes ? (cents[0] ?? 0) : 0,
      friends: friendIds.map((id, index) => ({ id, cents: cents[index + offset] ?? 0 })),
      remainingBasisPoints,
    });
  }

  const payerAmount = input.payerConsumes ? parseDecimalInput(input.payerAmount) : 0;
  const friendAmounts = friendIds.map((id) => parseDecimalInput(input.friendAmounts[id]));
  return withOwed({
    ...empty,
    payerCents: toCents(payerAmount),
    friends: friendIds.map((id, index) => ({ id, cents: toCents(friendAmounts[index] ?? 0) })),
    remainingCents:
      hasTotal && friendIds.length > 0
        ? sharesRemainingCents(input.totalAmount, payerAmount, friendAmounts)
        : 0,
  });
}

function withOwed(preview: SplitPreview): SplitPreview {
  return {
    ...preview,
    owedCents: preview.friends.reduce((acc, item) => acc + item.cents, 0),
  };
}

/** Montos listos para el servidor a partir de un reparto en porcentaje. */
export function percentDraftAmounts(input: SplitPreviewInput): {
  payerAmount: number;
  friendAmounts: { userId: string; amount: number }[];
} {
  const preview = previewSplit({ ...input, mode: "percent" });
  return {
    payerAmount: fromCents(preview.payerCents),
    friendAmounts: preview.friends.map((item) => ({
      userId: item.id,
      amount: fromCents(item.cents),
    })),
  };
}
