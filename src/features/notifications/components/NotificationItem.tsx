"use client";

import { NotificationIcon } from "@/features/notifications/components/NotificationIcon";
import {
  SettlementQuickActions,
  type PendingSettlementView,
} from "@/features/notifications/components/SettlementQuickActions";
import type { Notification } from "@/features/notifications/domain/models/Notification";

type NotificationItemProps = {
  notification: Notification;
  /** Tiempo relativo calculado en el servidor para no deshidratar con otra marca. */
  timeLabel: string;
  read: boolean;
  /** Pago que todavía espera que el usuario lo confirme o rechace. */
  pendingSettlement: PendingSettlementView | null;
  onOpen: () => void;
};

export function NotificationItem({
  notification,
  timeLabel,
  read,
  pendingSettlement,
  onOpen,
}: NotificationItemProps) {
  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        className="flex w-full items-start gap-3 px-4 pt-3.5 pb-3 text-left transition-colors hover:bg-surface-muted active:bg-surface-muted"
      >
        <NotificationIcon category={notification.category} unread={!read} />
        <span className={`flex min-w-0 flex-1 flex-col gap-0.5 ${read ? "opacity-70" : ""}`}>
          <span className="flex items-baseline justify-between gap-2">
            <span
              className={`line-clamp-2 text-[0.9375rem] text-foreground ${
                read ? "font-medium" : "font-semibold"
              }`}
            >
              {notification.title}
            </span>
            <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {timeLabel}
            </span>
          </span>
          <span className="line-clamp-2 text-sm leading-snug text-pretty text-muted-foreground">
            {notification.body}
          </span>
        </span>
        {read ? null : (
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary">
            <span className="sr-only">Sin leer</span>
          </span>
        )}
      </button>
      {pendingSettlement ? (
        <div className="pr-4 pb-3.5 pl-[4.25rem]">
          <SettlementQuickActions settlement={pendingSettlement} compact />
        </div>
      ) : null}
    </li>
  );
}
