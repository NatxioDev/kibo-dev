import type { CurrencyCode } from "@/core/domain/value-objects";
import type {
  AttentionShare,
  ExpenseDependent,
  ExpenseEditContext,
  ExpenseItemsSnapshot,
  FriendSplitDetail,
  HomeDebtSummary,
  PendingPayment,
  PersonBalance,
  ResolvedSplit,
  ServiceResult,
  SettlementWriteResult,
  SharedExpenseDetail,
  SharedExpenseSummary,
  SplitWriteResult,
  TransactionSplitLink,
} from "@/features/splits/domain/models";
import type { ItemizedSharePayload } from "@/features/splits/domain/itemizedPayload";
import type { DraftGuest } from "@/features/splits/domain/guests";

export interface SplitRepository {
  createExpense(split: ResolvedSplit): Promise<ServiceResult<SplitWriteResult>>;
  /** Igual que createExpense, más el detalle por productos. "me" es quien pagó. */
  createItemizedExpense(
    split: ResolvedSplit,
    detail: Pick<ItemizedSharePayload, "items" | "adjustments" | "dependents"> & {
      guests?: DraftGuest[];
    },
  ): Promise<ServiceResult<SplitWriteResult>>;
  replaceExpense(
    expenseId: string,
    split: ResolvedSplit,
  ): Promise<ServiceResult<SplitWriteResult>>;
  updateExpenseDetails(
    expenseId: string,
    details: Pick<
      ResolvedSplit,
      "date" | "merchant" | "description" | "categoryId" | "paymentMethodId"
    >,
  ): Promise<ServiceResult<null>>;
  voidExpense(expenseId: string): Promise<ServiceResult<null>>;
  classifyShare(
    shareId: string,
    categoryId: string,
  ): Promise<ServiceResult<{ transactionId: string }>>;
  disputeShare(shareId: string): Promise<ServiceResult<null>>;
  withdrawDispute(shareId: string): Promise<ServiceResult<null>>;
  requestSettlement(input: {
    creditorId: string;
    amount: number;
    currency: CurrencyCode;
  }): Promise<ServiceResult<SettlementWriteResult>>;
  /** Devuelve los ids de las notificaciones creadas para el deudor. */
  confirmSettlement(settlementId: string): Promise<ServiceResult<string[]>>;
  rejectSettlement(settlementId: string): Promise<ServiceResult<string[]>>;
  recordReceivedPayment(input: {
    debtorId: string;
    amount: number;
    currency: CurrencyCode;
  }): Promise<ServiceResult<SettlementWriteResult>>;
  countAttention(): Promise<
    ServiceResult<{ unclassified: number; disputes: number }>
  >;
  countPendingPayments(): Promise<ServiceResult<number>>;
  listPendingPayments(): Promise<ServiceResult<PendingPayment[]>>;
  listSharedExpenses(): Promise<ServiceResult<SharedExpenseSummary[]>>;
  listAttention(): Promise<ServiceResult<AttentionShare[]>>;
  listPersonBalances(): Promise<ServiceResult<PersonBalance[]>>;
  homeSummary(currency: CurrencyCode): Promise<ServiceResult<HomeDebtSummary>>;
  friendDetail(userId: string): Promise<ServiceResult<FriendSplitDetail>>;
  findByTransaction(
    transactionId: string,
  ): Promise<ServiceResult<TransactionSplitLink | null>>;
  getEditContext(
    expenseId: string,
  ): Promise<ServiceResult<ExpenseEditContext>>;
  shareDetail(
    expenseId: string,
  ): Promise<ServiceResult<SharedExpenseDetail>>;
  /** Niños a cargo de un gasto que puede ver quien mira: todos si pagó, o los suyos. */
  expenseDependents(
    expenseId: string,
  ): Promise<ServiceResult<ExpenseDependent[]>>;
  /** Partes, productos y ajustes de un gasto, para "Quién consumió qué". */
  expenseItems(
    expenseId: string,
  ): Promise<ServiceResult<ExpenseItemsSnapshot>>;
}
