import type { CurrencyCode } from "@/core/domain/value-objects";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import type {
  ExpenseStatus,
  PendingPayment,
  ShareStatus,
  SharedExpenseSummary,
} from "@/features/splits/domain/models";

export type RawShare = {
  userId: string;
  amount: number;
  status: ShareStatus;
  consumes: boolean;
};

export type RawSharedExpense = {
  id: string;
  payerId: string;
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  merchant: string | null;
  description: string | null;
  status: ExpenseStatus;
  shares: RawShare[];
};

export type RawSettlement = {
  id: string;
  debtorId: string;
  creditorId: string;
  amount: number;
  currency: CurrencyCode;
  createdAt: string;
};

export function emptyProfile(id: string): FriendProfile {
  return { id, username: null, display_name: null, avatar_url: null };
}

/**
 * Resume los gastos compartidos en la vista de un usuario.
 *
 * Un gasto que quedó activo pero del que el usuario ya no tiene parte propia
 * es un gasto del que lo sacaron al editar el reparto: no se lista.
 */
export function buildSharedExpenseSummaries(
  expenses: RawSharedExpense[],
  me: string,
  profiles: Record<string, FriendProfile>,
): SharedExpenseSummary[] {
  const items: SharedExpenseSummary[] = [];

  for (const expense of expenses) {
    const activeMine = expense.shares.find(
      (share) => share.userId === me && share.status !== "voided",
    );
    const voidedMine = expense.shares.find(
      (share) => share.userId === me && share.status === "voided",
    );

    if (expense.status === "active" && !activeMine && voidedMine) continue;

    const mine = activeMine ?? voidedMine ?? null;
    const counterparties: FriendProfile[] = [];
    const seen = new Set<string>();

    for (const share of expense.shares) {
      if (share.userId === me || seen.has(share.userId)) continue;
      // En un gasto anulado todas las partes quedan anuladas, pero igual
      // interesa saber con quién se hizo.
      if (expense.status === "active" && share.status === "voided") continue;
      seen.add(share.userId);
      counterparties.push(profiles[share.userId] ?? emptyProfile(share.userId));
    }

    items.push({
      id: expense.id,
      totalAmount: expense.totalAmount,
      currency: expense.currency,
      date: expense.date,
      merchant: expense.merchant,
      description: expense.description,
      status: expense.status,
      isPayer: expense.payerId === me,
      myAmount: mine?.amount ?? 0,
      myConsumes: mine?.consumes ?? true,
      myShareStatus: mine?.status ?? null,
      counterparties,
    });
  }

  return items;
}

/**
 * Arma la bandeja de pagos pendientes.
 *
 * Un settlement pendiente siempre lo pidió el deudor, así que si el usuario es
 * el acreedor le toca confirmar o rechazar; si es el deudor, espera.
 */
export function buildPendingPayments(
  settlements: RawSettlement[],
  me: string,
  profiles: Record<string, FriendProfile>,
): PendingPayment[] {
  return settlements.map((settlement) => {
    const isCreditor = settlement.creditorId === me;
    const counterpartyId = isCreditor ? settlement.debtorId : settlement.creditorId;
    return {
      id: settlement.id,
      amount: settlement.amount,
      currency: settlement.currency,
      role: isCreditor ? "creditor" : "debtor",
      counterparty: profiles[counterpartyId] ?? emptyProfile(counterpartyId),
      createdAt: settlement.createdAt,
    };
  });
}
