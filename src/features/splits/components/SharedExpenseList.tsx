import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup, ListRow } from "@/components/ui/ListGroup";
import { friendName } from "@/features/friends/components/FriendRow";
import type { SharedExpenseSummary } from "@/features/splits/domain/models";
import {
  formatMoneyAmount,
  formatTransactionDate,
} from "@/features/transactions/components/formatters";

type SharedExpenseListProps = {
  expenses: SharedExpenseSummary[];
};

export function SharedExpenseList({ expenses }: SharedExpenseListProps) {
  if (expenses.length === 0) {
    return (
      <EmptyState
        title="Todavía no hay gastos compartidos"
        description="Cuando divides un gasto con un amigo, aparece aquí."
      />
    );
  }

  return (
    <ListGroup
      title="Gastos compartidos"
      footer="El número de la derecha es el total del gasto."
    >
      {expenses.map((expense) => (
        <ListRow
          key={expense.id}
          href={
            expense.isPayer && expense.status === "active"
              ? `/friends/expenses/${expense.id}/edit`
              : undefined
          }
          title={expenseTitle(expense)}
          subtitle={expenseSubtitle(expense)}
          trailing={
            <span className="text-sm font-semibold tabular-nums">
              {formatMoneyAmount(expense.totalAmount, expense.currency)}
            </span>
          }
          muted={expense.status === "voided"}
        />
      ))}
    </ListGroup>
  );
}

function expenseTitle(expense: SharedExpenseSummary): string {
  const label = expense.merchant?.trim() || expense.description?.trim();
  return label || "Gasto compartido";
}

/**
 * El listado habla de gastos, no de saldos: el balance neto (descontando
 * disputas y pagos ya solicitados) vive en `/friends` y en el perfil del amigo.
 */
function expenseSubtitle(expense: SharedExpenseSummary): string {
  const parts = [formatTransactionDate(expense.date)];

  const names = expense.counterparties.map(friendName);
  if (names.length > 0) {
    parts.push(`con ${names.join(", ")}`);
  }

  if (expense.status === "voided") {
    parts.push("anulado");
  } else if (expense.myShareStatus === "disputed") {
    parts.push("en revisión");
  } else if (expense.isPayer && !expense.myConsumes) {
    parts.push("pagaste el total");
  } else {
    parts.push(`tu parte ${formatMoneyAmount(expense.myAmount, expense.currency)}`);
  }

  return parts.join(" · ");
}
