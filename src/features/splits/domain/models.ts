import type { CurrencyCode } from "@/core/domain/value-objects";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { DraftGuest } from "@/features/splits/domain/guests";
import type { AdjustmentKind } from "@/features/splits/domain/itemizedSplit";
import type { ResolvedDependent } from "@/features/splits/domain/dependents";

export type { ServiceResult };

export type ShareStatus = "pending" | "classified" | "disputed" | "voided";
export type ExpenseStatus = "active" | "voided";
export type SettlementStatus = "pending" | "confirmed" | "rejected";

export type SplitDraft = {
  payerConsumes: boolean;
  mode: "equal" | "custom";
  friendIds: string[];
  payerAmount: number;
  friendAmounts: { userId: string; amount: number }[];
  /** Invitados sin cuenta. Sus ids ("guest:...") van en friendIds y friendAmounts. */
  guests?: DraftGuest[];
};

export type ResolvedSplit = {
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  merchant: string | null;
  description: string | null;
  payerConsumes: boolean;
  payerAmount: number;
  categoryId: string | null;
  paymentMethodId: string | null;
  participants: { userId: string; amount: number }[];
  /** Invitados sin cuenta (KIBO-182): su parte queda por cobrar. */
  guests?: { name: string; amount: number }[];
  /** Niños a cargo: su parte ya está sumada a la de su adulto. */
  dependents?: ResolvedDependent[];
};

export type SplitWriteResult = {
  expenseId: string;
  transactionId: string | null;
  /** Cuántos invitados sin cuenta quedaron por cobrar. */
  guestCount?: number;
  /** Cuántos niños a cargo quedaron en el gasto. */
  dependentCount?: number;
  /** Notificaciones creadas para los deudores; se entregan por push después. */
  notificationIds: string[];
};

export type SettlementWriteResult = {
  id: string;
  /** Notificaciones creadas para la contraparte; se entregan por push después. */
  notificationIds: string[];
};

export type TransactionSplitLink = {
  expenseId: string;
  shareId: string;
  isPayer: boolean;
  shareAmount: number;
  currency: CurrencyCode;
  expenseStatus: ExpenseStatus;
  payerId: string;
  payerName: string;
};

export type ExpenseEditContext = {
  expenseId: string;
  isPayer: boolean;
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  merchant: string | null;
  description: string | null;
  payerConsumes: boolean;
  payerAmount: number;
  categoryId: string | null;
  paymentMethodId: string | null;
  transactionId: string | null;
  amountsLocked: boolean;
  /** Por qué no se puede cambiar el reparto, si no se puede. */
  amountsLockedReason?: string | null;
  participants: { userId: string; amount: number }[];
  /** Invitados sin cuenta del gasto. Con invitados el reparto queda fijo. */
  guests?: { id: string; name: string; amount: number }[];
};

export type SharedExpenseDetail = {
  expenseId: string;
  shareId: string;
  /** Quién pagó el gasto. */
  payer: FriendProfile;
  role: "payer" | "debtor";
  myAmount: number;
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  merchant: string | null;
  description: string | null;
  categoryNameSnapshot: string | null;
  shareStatus: ShareStatus;
  expenseStatus: ExpenseStatus;
};

/**
 * Partes, productos y ajustes guardados de un gasto, para "Quién consumió qué".
 * Los invitados sin cuenta se leen aparte (SupabaseGuestShareRepository).
 */
export type ExpenseItemsSnapshot = {
  shares: { userId: string; profile: FriendProfile; amount: number; consumes: boolean }[];
  items: {
    id: string;
    name: string;
    quantity: number;
    lineTotal: number;
    claims: { userId?: string; guestId?: string; dependentId?: string; weight: number }[];
  }[];
  adjustments: { kind: AdjustmentKind; isPercent: boolean; value: number }[];
  /** Niños a cargo que puede ver quien mira: todos si pagó, o los suyos. */
  dependents: ExpenseDependent[];
};

/** Un niño a cargo en un gasto ya guardado. */
export type ExpenseDependent = {
  id: string;
  name: string;
  amount: number;
  /** Quien pagó o un amigo que paga por él. */
  responsibleUserId: string | null;
  /** Un invitado sin cuenta que paga por él. */
  responsibleGuestId: string | null;
};

export type AttentionShare = {
  id: string;
  amount: number;
  currency: CurrencyCode;
  status: "pending" | "disputed";
  categoryNameSnapshot: string | null;
  role: "classify" | "mine" | "payer";
  date: string;
  merchant: string | null;
  description: string | null;
  counterpart: FriendProfile;
};

export type FriendAlertCounts = {
  requests: number;
  unclassified: number;
  disputes: number;
  /** Liquidaciones pendientes que el usuario tiene que confirmar. */
  paymentsToConfirm: number;
};

/**
 * Liquidación pendiente en la bandeja de pagos.
 * `creditor`: el usuario es el acreedor y tiene que confirmar o rechazar.
 * `debtor`: el usuario pidió el pago y espera que la contraparte lo confirme.
 */
export type PendingPayment = {
  id: string;
  amount: number;
  currency: CurrencyCode;
  role: "creditor" | "debtor";
  counterparty: FriendProfile;
  createdAt: string;
};

/** Gasto compartido visto desde el punto de vista del usuario. */
export type SharedExpenseSummary = {
  id: string;
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  merchant: string | null;
  description: string | null;
  status: ExpenseStatus;
  isPayer: boolean;
  /** Parte que le corresponde al usuario dentro del gasto. */
  myAmount: number;
  /** False cuando el usuario pagó el gasto pero no consumió. */
  myConsumes: boolean;
  /** Estado de la parte del usuario: por clasificar, en revisión o anulada. */
  myShareStatus: ShareStatus | null;
  counterparties: FriendProfile[];
};

export type CurrencyBalance = {
  currency: CurrencyCode;
  net: number;
  theyCanPay: number;
  iCanPay: number;
  inReview: boolean;
};

export type PersonBalance = {
  profile: FriendProfile;
  balances: CurrencyBalance[];
  hasHistory: boolean;
  pendingSettlement: boolean;
};

export type HomeDebtSummary = {
  currency: CurrencyCode;
  owedToMe: number;
  iOwe: number;
  hasHistory: boolean;
};

export type SettlementView = {
  id: string;
  debtorId: string;
  creditorId: string;
  amount: number;
  currency: CurrencyCode;
  status: SettlementStatus;
  initiatedBy: "debtor" | "creditor";
  createdAt: string;
};

export type HistoryEvent = {
  id: string;
  at: string;
  date: string;
  kind: "expense" | "payment";
  amount: number;
  currency: CurrencyCode;
  merchant: string | null;
  description: string | null;
  shareStatus: ShareStatus | null;
  settlementStatus: SettlementStatus | null;
  /** True when the other person owes me for this event. */
  theyOwe: boolean;
  iAmPayer: boolean;
  expenseId: string | null;
  amountsLocked: boolean;
};

export type FriendSplitDetail = {
  profile: FriendProfile;
  isFriend: boolean;
  balances: CurrencyBalance[];
  pendingSettlements: SettlementView[];
  history: HistoryEvent[];
};
