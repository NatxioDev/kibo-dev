"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { showToast } from "@/components/ui/Toast";
import type { CurrencyCode } from "@/core/domain/value-objects";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import { notifyFriendAlertsChanged } from "@/features/friends/hooks/usePendingFriendRequests";
import {
  confirmSettlementAction,
  rejectSettlementAction,
} from "@/features/splits/actions/split.action";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type PendingSettlementCardProps = {
  settlement: { id: string; amount: number; currency: CurrencyCode };
  counterparty: FriendProfile;
  /**
   * `creditor`: el usuario es el acreedor y tiene que confirmar o rechazar.
   * `debtor`: el usuario pidió el pago y espera la confirmación de la contraparte.
   */
  role: "creditor" | "debtor";
  /** Contexto extra bajo el texto (por ejemplo, la fecha del pedido). */
  meta?: ReactNode;
};

export function PendingSettlementCard({
  settlement,
  counterparty,
  role,
  meta,
}: PendingSettlementCardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [outcome, setOutcome] = useState<"confirmed" | "rejected" | null>(null);
  const name = friendName(counterparty);
  const theyPayMe = role === "creditor";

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
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <p className="text-sm text-pretty text-foreground">
        {theyPayMe
          ? `${name} dice que te pagó ${formatMoneyAmount(settlement.amount, settlement.currency)}.`
          : `Falta que ${name} confirme tu pago de ${formatMoneyAmount(settlement.amount, settlement.currency)}.`}
      </p>
      {error ? <Alert>{error}</Alert> : null}
      {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
      {theyPayMe ? (
        <div className="flex gap-2">
          <Button
            type="button"
            loading={pending && !rejectOpen}
            disabled={pending}
            onClick={confirm}
            className="flex-1"
          >
            {pending && !rejectOpen ? "Confirmando…" : "Recibido"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => setRejectOpen(true)}
            className="flex-1"
          >
            Rechazar
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={rejectOpen}
        title="¿Rechazar este pago?"
        description="El saldo no cambia. La otra persona puede volver a marcarlo."
        confirmLabel="Rechazar pago"
        pendingLabel="Rechazando…"
        loading={pending && rejectOpen}
        onConfirm={reject}
        onClose={() => {
          if (!pending) setRejectOpen(false);
        }}
      />
    </div>
  );
}
