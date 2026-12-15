import type { CategoryExpense } from "@/features/dashboard/types";

/** Cuántas categorías se muestran por nombre; el resto se agrupa. */
export const TOP_CATEGORIES = 3;

export function groupTopCategories(
  items: CategoryExpense[],
  limit: number = TOP_CATEGORIES,
): { top: CategoryExpense[]; rest: { count: number; amount: number; percentage: number } | null } {
  const top = items.slice(0, limit);
  const others = items.slice(limit);
  if (others.length === 0) return { top, rest: null };
  return {
    top,
    rest: {
      count: others.length,
      amount: others.reduce((sum, item) => sum + item.amount, 0),
      percentage:
        Math.round(others.reduce((sum, item) => sum + item.percentage, 0) * 10) / 10,
    },
  };
}
