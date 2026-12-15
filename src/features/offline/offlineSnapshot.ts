import type { DashboardData } from "@/features/dashboard/types";
import type {
  Account,
  Category,
  TransactionCurrency,
  TransactionType,
} from "@/features/transactions/domain/models";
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
  /** Opciones para registrar un movimiento sin conexión desde `offline.html`. */
  catalog: OfflineSnapshotCatalog;
};

export type OfflineSnapshotCatalog = {
  /** Cuentas activas; la primera es la que el formulario elige por defecto. */
  accounts: { id: string; name: string; currency: TransactionCurrency }[];
  categories: { id: string; name: string; icon: string; type: TransactionType }[];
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
  accounts = [],
  categories = [],
  now = new Date(),
}: {
  userId: string;
  data: DashboardData;
  accounts?: Account[];
  categories?: Category[];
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
    catalog: {
      accounts: accounts
        .filter((account) => account.is_active)
        .map(({ id, name, currency }) => ({ id, name, currency })),
      categories: categories
        .filter((category) => category.is_active)
        .map(({ id, name, icon, type }) => ({
          id,
          name,
          icon: icon?.trim() || (type === "INCOME" ? "💰" : "📦"),
          type,
        })),
    },
  };
}
