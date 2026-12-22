import type {
  Notification,
  NotificationGroup,
} from "@/features/notifications/domain/models/Notification";

export type NotificationFilter = "all" | "unread" | "shared_expenses" | "payments";

export const NOTIFICATION_FILTERS: { value: NotificationFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "unread", label: "Sin leer" },
  { value: "shared_expenses", label: "Cobros" },
  { value: "payments", label: "Pagos" },
];

const CATEGORY_LABELS: Record<Notification["category"], string> = {
  shared_expenses: "Cobro compartido",
  payments: "Pago",
  releases: "Novedades",
  marketing: "Kibo",
};

const FALLBACK_URL = "/notifications";

export function matchesFilter(
  notification: Notification,
  filter: NotificationFilter,
  readIds: ReadonlySet<string> = new Set(),
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "unread":
      return notification.read_at == null && !readIds.has(notification.id);
    default:
      return notification.category === filter;
  }
}

/** Aplica el filtro y descarta los grupos que quedan vacíos. */
export function filterNotificationGroups(
  groups: NotificationGroup[],
  filter: NotificationFilter,
  readIds: ReadonlySet<string> = new Set(),
): NotificationGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => matchesFilter(item, filter, readIds)),
    }))
    .filter((group) => group.items.length > 0);
}

export function countUnread(
  groups: NotificationGroup[],
  readIds: ReadonlySet<string> = new Set(),
): number {
  return groups.reduce(
    (sum, group) =>
      sum +
      group.items.filter((item) => item.read_at == null && !readIds.has(item.id)).length,
    0,
  );
}

export function notificationCategoryLabel(notification: Notification): string {
  return CATEGORY_LABELS[notification.category];
}

/** Texto del botón que lleva a lo que avisa la notificación. */
export function notificationActionLabel(notification: Notification): string {
  switch (notification.type) {
    case "shared_expense.created":
    case "shared_expense.updated":
    case "shared_expense.voided":
      return "Ver el cobro";
    case "settlement.requested":
    case "settlement.confirmed":
    case "settlement.rejected":
      return "Ver la cuenta con tu amigo";
    case "release.published":
      return "Ver las novedades";
    default:
      return "Abrir";
  }
}

/** Solo rutas internas: un dato mal formado nunca debe sacar de la app. */
export function notificationHref(notification: Notification): string {
  const url = notification.url?.trim() ?? "";
  if (!url.startsWith("/") || url.startsWith("//")) return FALLBACK_URL;
  return url;
}

/** Id de la liquidación si la notificación es un pago que espera confirmación. */
export function pendingSettlementId(notification: Notification): string | null {
  if (notification.type !== "settlement.requested") return null;
  const id = notification.data?.settlementId;
  return typeof id === "string" && id ? id : null;
}

/** Id del gasto compartido del que habla la notificación, si lo hay. */
export function notificationExpenseId(notification: Notification): string | null {
  if (notification.category !== "shared_expenses") return null;
  const id = notification.data?.expenseId;
  return typeof id === "string" && id ? id : null;
}
