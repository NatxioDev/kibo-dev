"use client";

import { useMemo, useState, useTransition } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup } from "@/components/ui/ListGroup";
import { Segmented } from "@/components/ui/Segmented";
import { markNotificationsReadAction } from "@/features/notifications/actions/notification.action";
import { NotificationDetailSheet } from "@/features/notifications/components/NotificationDetailSheet";
import { NotificationItem } from "@/features/notifications/components/NotificationItem";
import type { PendingSettlementView } from "@/features/notifications/components/SettlementQuickActions";
import type {
  Notification,
  NotificationGroup,
} from "@/features/notifications/domain/models/Notification";
import {
  NOTIFICATION_FILTERS,
  countUnread,
  filterNotificationGroups,
  pendingSettlementId,
  type NotificationFilter,
} from "@/features/notifications/domain/notificationView";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/features/notifications/notificationEvents";

const EMPTY_FILTER_COPY: Record<NotificationFilter, string> = {
  all: "Te avisamos cuando te kibeen, te paguen o Kibo traiga novedades.",
  unread: "Ya leíste todo. Cuando llegue algo nuevo, aparece acá.",
  shared_expenses: "Cuando un amigo te pase un cobro, lo vas a ver acá.",
  payments: "Cuando te paguen o confirmen un pago, lo vas a ver acá.",
};

type NotificationCenterProps = {
  groups: NotificationGroup[];
  /** Tiempo relativo por id, calculado en el servidor. */
  timeLabels: Record<string, string>;
  /** Pagos por confirmar del usuario, por id de liquidación. */
  pendingSettlements: Record<string, PendingSettlementView>;
};

export function NotificationCenter({
  groups,
  timeLabels,
  pendingSettlements,
}: NotificationCenterProps) {
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [selected, setSelected] = useState<Notification | null>(null);
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(() => new Set());
  const [, startTransition] = useTransition();

  const visible = useMemo(
    () => filterNotificationGroups(groups, filter, readIds),
    [groups, filter, readIds],
  );
  const unread = countUnread(groups, readIds);

  const isRead = (notification: Notification) =>
    notification.read_at != null || readIds.has(notification.id);

  const settlementFor = (notification: Notification) => {
    const id = pendingSettlementId(notification);
    return id ? (pendingSettlements[id] ?? null) : null;
  };

  // Abrir no navega: muestra el detalle y marca como leída sin refrescar la ruta.
  const open = (notification: Notification) => {
    setSelected(notification);
    if (isRead(notification)) return;

    setReadIds((current) => new Set(current).add(notification.id));
    startTransition(async () => {
      const result = await markNotificationsReadAction([notification.id], {
        revalidate: false,
      });
      if (result.success) {
        window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
      }
    });
  };

  const options = NOTIFICATION_FILTERS.map((option) => ({
    value: option.value,
    label: option.value === "unread" && unread > 0 ? `${option.label} · ${unread}` : option.label,
  }));

  return (
    <>
      <Reveal>
        <Segmented
          label="Filtrar notificaciones"
          value={filter}
          options={options}
          onChange={setFilter}
        />
      </Reveal>

      {visible.length === 0 ? (
        <Reveal>
          <EmptyState
            title={filter === "all" ? "Todo tranquilo por acá" : "Nada por acá"}
            description={EMPTY_FILTER_COPY[filter]}
          />
        </Reveal>
      ) : (
        visible.map((group) => (
          <Reveal key={group.period}>
            <ListGroup title={group.label}>
              {group.items.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  timeLabel={timeLabels[notification.id] ?? ""}
                  read={isRead(notification)}
                  pendingSettlement={settlementFor(notification)}
                  onOpen={() => open(notification)}
                />
              ))}
            </ListGroup>
          </Reveal>
        ))
      )}

      <NotificationDetailSheet
        notification={selected}
        pendingSettlement={selected ? settlementFor(selected) : null}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
