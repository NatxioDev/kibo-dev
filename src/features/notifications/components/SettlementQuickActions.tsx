"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { showToast } from "@/components/ui/Toast";
import type { CurrencyCode } from "@/core/domain/value-objects";
import { notifyFriendAlertsChanged } from "@/features/friends/hooks/usePendingFriendRequests";
import {
  confirmSettlementAction,
  rejectSettlementAction,
} from "@/features/splits/actions/split.action";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

/** Pago que un amigo marcó como hecho y espera que el usuario lo confirme. */
export type PendingSettlementView = {
  id: string;
  amount: number;
  currency: CurrencyCode;
  counterpartyName: string;
};

type SettlementQuickActionsProps = {
  settlement: PendingSettlementView;
  /** En la fila del listado: solo el monto y los botones. */
  compact?: boolean;
};

export function SettlementQuickActions({
  settlement,
  compact = false,
}: SettlementQuickActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [outcome, setOutcome] = useState<"confirmed" | "rejected" | null>(null);
  const amount = formatMoneyAmount(settlement.amount, settlement.currency);

  function confirm() {
    setError(null);
    setOutcome("confirmed");
    startTransition(async () => {
      const result = await confirmSettlementAction(settlement.id);
      if (!result.success) {
        setOutcome(null);
        setError(result.error);
        return;
      }
      showToast("Pago confirmado");
      notifyFriendAlertsChanged();
      router.refresh();
    });
  }

  function reject() {
    setError(null);
    setRejectOpen(false);
    setOutcome("rejected");
    startTransition(async () => {
      const result = await rejectSettlementAction(settlement.id);
      if (!result.success) {
        setOutcome(null);
        setError(result.error);
        return;
      }
      showToast("Pago rechazado");
      notifyFriendAlertsChanged();
      router.refresh();
    });
  }

  if (outcome === "confirmed") {
    return <p className="text-sm font-semibold text-foreground">Pago confirmado.</p>;
  }
  if (outcome === "rejected") {
    return <p className="text-sm font-semibold text-foreground">Pago rechazado.</p>;
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-sm text-pretty text-muted-foreground">
        {compact
          ? `${amount} por confirmar`
          : `${settlement.counterpartyName} dice que te pagó ${amount}.`}
      </p>
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex gap-2">
        <Button
          type="button"
          size={compact ? "sm" : "md"}
          loading={pending && outcome === "confirmed"}
          disabled={pending}
          onClick={confirm}
          className={compact ? "" : "flex-1"}
        >
          Recibido
        </Button>
        <Button
          type="button"
          variant="secondary"
          size={compact ? "sm" : "md"}
          disabled={pending}
          onClick={() => setRejectOpen(true)}
          className={compact ? "" : "flex-1"}
        >
          No me llegó
        </Button>
      </div>
      <ConfirmDialog
        open={rejectOpen}
        title="¿Rechazar este pago?"
        description="El saldo no cambia. La otra persona puede volver a marcarlo."
        confirmLabel="Rechazar pago"
        pendingLabel="Rechazando…"
        loading={pending && outcome === "rejected"}
        onConfirm={reject}
        onClose={() => {
          if (!pending) setRejectOpen(false);
        }}
      />
    </div>
  );
}
