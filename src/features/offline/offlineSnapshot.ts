import type { DashboardData } from "@/features/dashboard/types";
import {
  formatMoneyAmount,
  formatTransactionAmount,
  formatTransactionDate,
  formatTransactionTime,
} from "@/features/transactions/components/formatters";

/**
 * Copia del inicio que se guarda en el dispositivo para mostrarla sin conexión
 * (`public/offline.html`). Va ya formateada en texto porque esa página es HTML
 * estático y no puede importar los formateadores de la app.
 */
export type OfflineSnapshot = {
  version: typeof OFFLINE_SNAPSHOT_VERSION;
  userId: string;
  /** Momento en que se armaron los datos (ISO). */
  savedAt: string;
  periodLabel: string;
  balance: string;
  balanceNegative: boolean;
  income: string;
  expense: string;
  categories: OfflineSnapshotCategory[];
  recent: OfflineSnapshotTransaction[];
};

export type OfflineSnapshotCategory = {
  icon: string;
  name: string;
  amount: string;
  percentage: number;
};

export type OfflineSnapshotTransaction = {
  icon: string;
  title: string;
  subtitle: string;
  amount: string;
  income: boolean;
};

export const OFFLINE_SNAPSHOT_VERSION = 1;
export const OFFLINE_RECENT_LIMIT = 8;
export const OFFLINE_CATEGORIES_LIMIT = 4;

export function buildOfflineSnapshot({
  userId,
  data,
  now = new Date(),
}: {
  userId: string;
  data: DashboardData;
  now?: Date;
}): OfflineSnapshot {
  const { currency } = data;

  return {
    version: OFFLINE_SNAPSHOT_VERSION,
    userId,
    savedAt: now.toISOString(),
    periodLabel: data.periodLabel,
    balance: formatMoneyAmount(data.balance, currency),
    balanceNegative: data.balance < 0,
    income: formatMoneyAmount(data.income, currency),
    expense: formatMoneyAmount(data.expense, currency),
    categories: data.expensesByCategory
      .slice(0, OFFLINE_CATEGORIES_LIMIT)
      .map((category) => ({
        icon: category.icon?.trim() || "📦",
        name: category.name,
        amount: formatMoneyAmount(category.amount, currency),
        percentage: Math.round(category.percentage),
      })),
    recent: data.recent.slice(0, OFFLINE_RECENT_LIMIT).map((transaction) => {
      const income = transaction.type === "INCOME";
      const categoryName = transaction.category?.name ?? "Sin categoría";
      const time = formatTransactionTime(transaction.created_at);
      const date = formatTransactionDate(transaction.date);

      return {
        icon: transaction.category?.icon?.trim() || (income ? "💰" : "📦"),
        title: transaction.merchant?.trim() || categoryName,
        subtitle: `${categoryName} · ${time ? `${date} · ${time}` : date}`,
        amount: formatTransactionAmount(
          transaction.amount,
          transaction.currency,
          transaction.type,
        ),
        income,
      };
    }),
  };
}
