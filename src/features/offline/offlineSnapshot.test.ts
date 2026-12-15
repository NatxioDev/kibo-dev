import { describe, expect, it } from "vitest";
import type { DashboardData } from "@/features/dashboard/types";
import { NO_MASCOT_SIGNALS } from "@/features/mascot/types";
import {
  formatMoneyAmount,
  formatTransactionAmount,
} from "@/features/transactions/components/formatters";
import type {
  Account,
  Category,
  TransactionWithRelations,
} from "@/features/transactions/domain/models";
import {
  buildOfflineSnapshot,
  OFFLINE_CATEGORIES_LIMIT,
  OFFLINE_RECENT_LIMIT,
} from "./offlineSnapshot";

const NOW = new Date("2026-12-15T18:00:00Z");

function tx(overrides: Partial<TransactionWithRelations> = {}): TransactionWithRelations {
  return {
    id: "tx",
    user_id: "user-1",
    account_id: null,
    category_id: null,
    payment_method_id: null,
    type: "EXPENSE",
    amount: 25.5,
    currency: "BOB",
    date: "2026-12-14",
    merchant: null,
    description: "nota privada",
    source: "MANUAL",
    status: "CONFIRMED",
    created_at: "2026-12-14T16:30:00Z",
    updated_at: "2026-12-14T16:30:00Z",
    account: null,
    category: null,
    payment_method: null,
    ...overrides,
  };
}

function dashboard(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    period: "this_month",
    currency: "BOB",
    periodLabel: "Diciembre 2026",
    income: 1000,
    expense: 1250.75,
    balance: -250.75,
    expensesByCategory: [],
    recent: [],
    isEmpty: false,
    mascot: NO_MASCOT_SIGNALS,
    comparison: null,
    ...overrides,
  };
}

describe("buildOfflineSnapshot", () => {
  it("guarda los totales ya formateados y la fecha en que se armó", () => {
    const snapshot = buildOfflineSnapshot({ userId: "user-1", data: dashboard(), now: NOW });

    expect(snapshot).toMatchObject({
      version: 1,
      userId: "user-1",
      savedAt: NOW.toISOString(),
      periodLabel: "Diciembre 2026",
      balance: formatMoneyAmount(-250.75, "BOB"),
      balanceNegative: true,
      income: formatMoneyAmount(1000, "BOB"),
      expense: formatMoneyAmount(1250.75, "BOB"),
    });
  });

  it("arma cada movimiento como en el inicio, sin la descripción", () => {
    const snapshot = buildOfflineSnapshot({
      userId: "user-1",
      data: dashboard({
        recent: [
          tx({
            merchant: "  Hipermaxi ",
            category: { id: "c1", name: "Súper", icon: "🛒" },
          }),
          tx({ type: "INCOME", amount: 500, merchant: null, category: null }),
        ],
      }),
      now: NOW,
    });

    expect(snapshot.recent).toEqual([
      {
        icon: "🛒",
        title: "Hipermaxi",
        subtitle: "Súper · 14 Dic · 12:30",
        amount: formatTransactionAmount(25.5, "BOB", "EXPENSE"),
        income: false,
      },
      {
        icon: "💰",
        title: "Sin categoría",
        subtitle: "Sin categoría · 14 Dic · 12:30",
        amount: formatTransactionAmount(500, "BOB", "INCOME"),
        income: true,
      },
    ]);
    expect(JSON.stringify(snapshot)).not.toContain("nota privada");
  });

  it("limita movimientos y categorías", () => {
    const snapshot = buildOfflineSnapshot({
      userId: "user-1",
      data: dashboard({
        recent: Array.from({ length: OFFLINE_RECENT_LIMIT + 3 }, () => tx()),
        expensesByCategory: Array.from({ length: OFFLINE_CATEGORIES_LIMIT + 2 }, (_, index) => ({
          categoryId: `c${index}`,
          name: `Cat ${index}`,
          icon: "",
          amount: 10,
          percentage: 12.6,
        })),
      }),
      now: NOW,
    });

    expect(snapshot.recent).toHaveLength(OFFLINE_RECENT_LIMIT);
    expect(snapshot.categories).toHaveLength(OFFLINE_CATEGORIES_LIMIT);
    expect(snapshot.categories[0]).toEqual({
      icon: "📦",
      name: "Cat 0",
      amount: formatMoneyAmount(10, "BOB"),
      percentage: 13,
    });
  });

  it("lleva las cuentas y categorías activas para registrar sin conexión", () => {
    const stamp = "2026-12-01T00:00:00Z";
    const account = (id: string, is_active: boolean): Account => ({
      id,
      user_id: "user-1",
      name: `Cuenta ${id}`,
      type: "CASH",
      currency: "USD",
      is_active,
      created_at: stamp,
      updated_at: stamp,
    });
    const category = (
      id: string,
      type: Category["type"],
      icon: string | null,
      is_active = true,
    ): Category => ({
      id,
      user_id: "user-1",
      name: `Categoría ${id}`,
      type,
      icon,
      is_active,
      created_at: stamp,
      updated_at: stamp,
    });

    const snapshot = buildOfflineSnapshot({
      userId: "user-1",
      data: dashboard(),
      accounts: [account("a1", true), account("a2", false)],
      categories: [
        category("c1", "EXPENSE", "🍔"),
        category("c2", "INCOME", null),
        category("c3", "EXPENSE", " "),
        category("c4", "EXPENSE", "🚕", false),
      ],
      now: NOW,
    });

    expect(snapshot.catalog.accounts).toEqual([
      { id: "a1", name: "Cuenta a1", currency: "USD" },
    ]);
    expect(snapshot.catalog.categories).toEqual([
      { id: "c1", name: "Categoría c1", icon: "🍔", type: "EXPENSE" },
      { id: "c2", name: "Categoría c2", icon: "💰", type: "INCOME" },
      { id: "c3", name: "Categoría c3", icon: "📦", type: "EXPENSE" },
    ]);
  });

  it("sin cuentas ni categorías deja el catálogo vacío", () => {
    const snapshot = buildOfflineSnapshot({ userId: "user-1", data: dashboard(), now: NOW });
    expect(snapshot.catalog).toEqual({ accounts: [], categories: [] });
  });
});
