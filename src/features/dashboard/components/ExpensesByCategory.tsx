import Link from "next/link";
import { GrowBar } from "@/components/motion/GrowBar";
import { Card } from "@/components/ui/Card";
import {
  type CategoryColorMap,
  categoryColorOf,
} from "@/features/categories/categoryColor";
import type { CategoryExpense } from "@/features/dashboard/types";
import { groupTopCategories } from "@/features/dashboard/utils/topCategories";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";
import type { TransactionCurrency } from "@/features/transactions/types";

type ExpensesByCategoryProps = {
  items: CategoryExpense[];
  currency: TransactionCurrency;
  colors: CategoryColorMap;
};

type Slice = {
  key: string;
  label: string;
  icon: string | null;
  amount: number;
  percentage: number;
  color: string | null;
};

export function ExpensesByCategory({
  items,
  currency,
  colors,
}: ExpensesByCategoryProps) {
  const { top, rest } = groupTopCategories(items);
  const slices: Slice[] = [
    ...top.map((item) => ({
      key: item.categoryId ?? "none",
      label: item.name,
      icon: item.icon,
      amount: item.amount,
      percentage: item.percentage,
      color: categoryColorOf(colors, item.categoryId),
    })),
    ...(rest
      ? [
          {
            key: "rest",
            label:
              rest.count === 1 ? "1 categoría más" : `${rest.count} categorías más`,
            icon: null,
            amount: rest.amount,
            percentage: rest.percentage,
            color: null,
          },
        ]
      : []),
  ];
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);

  return (
    <Card as="section" className="flex flex-col gap-4 px-5 py-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold tracking-[-0.03em] text-foreground">
          ¿En qué se fue?
        </h2>
        <Link
          href="/reportes"
          className="text-sm font-medium text-primary hover:opacity-80"
        >
          Reportes →
        </Link>
      </div>

      {slices.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay gastos en este período para esta moneda.
        </p>
      ) : (
        <>
          <div
            className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-track"
            aria-hidden
          >
            {slices.map((slice, index) => (
              <GrowBar
                key={slice.key}
                percent={total > 0 ? (slice.amount / total) * 100 : 0}
                delay={0.3 + index * 0.06}
                className={`h-full shrink-0 first:rounded-l-full last:rounded-r-full ${
                  slice.color ? "" : "bg-muted-foreground/35"
                }`}
                style={slice.color ? { backgroundColor: slice.color } : undefined}
              />
            ))}
          </div>

          <ul className="flex flex-col gap-3">
            {slices.map((slice) => (
              <li key={slice.key} className="flex items-center gap-3 text-sm">
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    slice.color ? "" : "bg-muted-foreground/35"
                  }`}
                  style={slice.color ? { backgroundColor: slice.color } : undefined}
                />
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {slice.icon ? <span aria-hidden>{slice.icon} </span> : null}
                  {slice.label}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  {formatMoneyAmount(slice.amount, currency)}
                </span>
                <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {slice.percentage.toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
