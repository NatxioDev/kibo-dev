"use client";

import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListGroup";
import { friendName } from "@/features/friends/components/FriendRow";
import { PendingSettlementCard } from "@/features/splits/components/PendingSettlementCard";
import type { PendingPayment } from "@/features/splits/domain/models";
import {
  formatAppDate,
  formatMoneyAmount,
  formatTransactionDate,
} from "@/features/transactions/components/formatters";

type PaymentsInboxProps = {
  payments: PendingPayment[];
};

export function PaymentsInbox({ payments }: PaymentsInboxProps) {
  const toConfirm = payments.filter((payment) => payment.role === "creditor");
  const waiting = payments.filter((payment) => payment.role === "debtor");

  if (payments.length === 0) {
    return (
      <EmptyState
        mood="idle"
        title="No hay pagos pendientes"
        description="Cuando alguien te pague algo, o cuando tú le pagues a un amigo, lo verás aquí."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {toConfirm.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="px-4 text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            Esperando tu confirmación · {toConfirm.length}
          </h2>
          <ul className="flex flex-col gap-3">
            {toConfirm.map((payment) => (
              <li key={payment.id}>
                <PendingSettlementCard
                  settlement={payment}
                  counterparty={payment.counterparty}
                  role={payment.role}
                  meta={`Pedido el ${formatTransactionDate(formatAppDate(payment.createdAt))}`}
                />
              </li>
            ))}
          </ul>
          <p className="px-4 text-sm text-pretty text-muted-foreground">
            Confirma si te llegó el dinero. Si no, recházalo y la otra persona puede marcarlo de nuevo.
          </p>
        </section>
      ) : null}

      {waiting.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="px-4 text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            Esperando que confirmen · {waiting.length}
          </h2>
          <ul className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
            {waiting.map((payment) => (
              <ListRow
                key={payment.id}
                title={`Esperando que ${friendName(payment.counterparty)} confirme`}
                subtitle={`Marcado el ${formatTransactionDate(formatAppDate(payment.createdAt))}`}
                trailing={
                  <span className="text-sm font-semibold tabular-nums">
                    {formatMoneyAmount(payment.amount, payment.currency)}
                  </span>
                }
              />
            ))}
          </ul>
          <p className="px-4 text-sm text-pretty text-muted-foreground">
            Marcaste que pagaste. La otra persona lo confirma y el saldo se ajusta.
          </p>
        </section>
      ) : null}
    </div>
  );
}
