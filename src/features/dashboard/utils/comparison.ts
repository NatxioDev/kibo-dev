import type { DashboardPeriod } from "@/features/dashboard/types";

const MONTHS_LOWER = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

export type ExpenseComparison = {
  /** Variación porcentual redondeada; negativa cuando se gastó menos. */
  percent: number;
  /** Mes con el que se compara, en minúsculas ("noviembre"). */
  previousMonth: string;
  /** `true` cuando se compara contra el mismo tramo del mes anterior. */
  toDate: boolean;
};

type ExpenseLike = { type: string; amount: number; date: string };

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function toDateString(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Rango del período con el que se compara el gasto:
 * - "Este mes": el mes anterior, del día 1 al mismo día de hoy.
 * - "Mes pasado": el mes completo anterior a ese.
 * - "Últimos 3 meses": sin comparación.
 */
export function getComparisonRange(
  period: DashboardPeriod,
  now: Date = new Date(),
): { from: string; to: string; monthIndex: number; toDate: boolean } | null {
  if (period === "last_3_months") return null;

  const offset = period === "this_month" ? 1 : 2;
  const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  const year = start.getFullYear();
  const monthIndex = start.getMonth();
  const lastDay = lastDayOfMonth(year, monthIndex);
  const endDay =
    period === "this_month" ? Math.min(now.getDate(), lastDay) : lastDay;

  return {
    from: toDateString(year, monthIndex, 1),
    to: toDateString(year, monthIndex, endDay),
    monthIndex,
    toDate: period === "this_month",
  };
}

/**
 * Compara el gasto del período con el período anterior equivalente.
 * Devuelve `null` si no hay con qué comparar (sin gasto en alguno de los dos).
 */
export function compareExpenses(
  currentExpense: number,
  previousTransactions: ExpenseLike[],
  range: NonNullable<ReturnType<typeof getComparisonRange>>,
): ExpenseComparison | null {
  const previousExpense = previousTransactions
    .filter(
      (t) => t.type === "EXPENSE" && t.date >= range.from && t.date <= range.to,
    )
    .reduce((sum, t) => sum + t.amount, 0);

  if (previousExpense <= 0 || currentExpense <= 0) return null;

  return {
    percent: Math.round(((currentExpense - previousExpense) / previousExpense) * 100),
    previousMonth: MONTHS_LOWER[range.monthIndex],
    toDate: range.toDate,
  };
}

/** Frase para la tarjeta de balance, p. ej. "Gastaste 8% menos que en noviembre a esta altura del mes". */
export function describeComparison(comparison: ExpenseComparison): string {
  const tail = comparison.toDate
    ? `que en ${comparison.previousMonth} a esta altura del mes`
    : `que en ${comparison.previousMonth}`;

  if (comparison.percent === 0) {
    return comparison.toDate
      ? `Gastaste lo mismo que en ${comparison.previousMonth} a esta altura del mes`
      : `Gastaste lo mismo que en ${comparison.previousMonth}`;
  }

  const amount = Math.abs(comparison.percent);
  const direction = comparison.percent < 0 ? "menos" : "más";
  return `Gastaste ${amount}% ${direction} ${tail}`;
}
