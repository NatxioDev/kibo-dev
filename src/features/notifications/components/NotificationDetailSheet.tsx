"use client";

import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { getNotificationExpenseAction } from "@/features/notifications/actions/notification.action";
import {
  SettlementQuickActions,
  type PendingSettlementView,
} from "@/features/notifications/components/SettlementQuickActions";
import type { Notification } from "@/features/notifications/domain/models/Notification";
import {
  notificationActionLabel,
  notificationCategoryLabel,
  notificationExpenseId,
  notificationHref,
} from "@/features/notifications/domain/notificationView";
import type { SharedExpenseDetail } from "@/features/splits/domain/models";
import {
  APP_TIME_ZONE,
  formatMoneyAmount,
  formatTransactionDate,
} from "@/features/transactions/components/formatters";
import { friendName } from "@/features/friends/components/FriendRow";

const dateTimeFormatter = new Intl.DateTimeFormat("es-BO", {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

type NotificationDetailSheetProps = {
  notification: Notification | null;
  pendingSettlement: PendingSettlementView | null;
  onClose: () => void;
};

export function NotificationDetailSheet({
  notification,
  pendingSettlement,
  onClose,
}: NotificationDetailSheetProps) {
  return (
    <BottomSheet
      open={notification != null}
      title={notification?.title ?? ""}
      description={
        notification
          ? `${notificationCategoryLabel(notification)} · ${dateTimeFormatter.format(
              new Date(notification.created_at),
            )}`
          : undefined
      }
      onClose={onClose}
      footer={
        notification ? (
          <Button href={notificationHref(notification)} size="lg" className="w-full">
            {notificationActionLabel(notification)}
          </Button>
        ) : null
      }
    >
      {notification ? (
        <div className="flex flex-col gap-4 pb-2">
          <p className="text-base leading-relaxed text-pretty whitespace-pre-line text-foreground">
            {notification.body}
          </p>
          {pendingSettlement ? (
            <div className="rounded-card border border-border bg-surface-muted p-4">
              <SettlementQuickActions settlement={pendingSettlement} />
            </div>
          ) : null}
          <ExpenseContext
            key={notification.id}
            expenseId={notificationExpenseId(notification)}
          />
        </div>
      ) : null}
    </BottomSheet>
  );
}

type ExpenseState =
  | { status: "loading" }
  | { status: "ready"; detail: SharedExpenseDetail }
  | { status: "error" };

function ExpenseContext({ expenseId }: { expenseId: string | null }) {
  const [state, setState] = useState<ExpenseState>({ status: "loading" });

  useEffect(() => {
    if (!expenseId) return;
    let cancelled = false;
    getNotificationExpenseAction(expenseId).then((result) => {
      if (cancelled) return;
      setState(result.success ? { status: "ready", detail: result.data } : { status: "error" });
    });
    return () => {
      cancelled = true;
    };
  }, [expenseId]);

  if (!expenseId || state.status === "error") return null;

  if (state.status === "loading") {
    return (
      <div
        aria-hidden
        className="h-28 animate-pulse rounded-card border border-border bg-surface-muted"
      />
    );
  }

  const { detail } = state;
  const what = detail.merchant ?? detail.description ?? detail.categoryNameSnapshot ?? "Cobro compartido";
  const voided = detail.expenseStatus === "voided";

  return (
    <section
      aria-label="Detalle del cobro"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-muted p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-semibold text-foreground">{what}</span>
        <span className="shrink-0 text-sm text-muted-foreground">
          {formatTransactionDate(detail.date)}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">Total</dt>
          <dd className="font-display text-lg font-semibold tabular-nums text-foreground">
            {formatMoneyAmount(detail.totalAmount, detail.currency)}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">
            {detail.role === "payer" ? "Tu parte" : "Te toca"}
          </dt>
          <dd className="font-display text-lg font-bold tabular-nums text-foreground">
            {formatMoneyAmount(detail.myAmount, detail.currency)}
          </dd>
        </div>
      </dl>
      <p className="text-sm text-muted-foreground">
        {voided
          ? "Este cobro se anuló."
          : detail.role === "debtor"
            ? `Lo pagó ${friendName(detail.payer)}.`
            : "Lo pagaste tú."}
      </p>
    </section>
  );
}
