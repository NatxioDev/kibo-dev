import { describe, expect, it } from "vitest";
import type {
  Notification,
  NotificationGroup,
} from "@/features/notifications/domain/models/Notification";
import {
  countUnread,
  filterNotificationGroups,
  notificationActionLabel,
  notificationExpenseId,
  notificationHref,
  pendingSettlementId,
} from "@/features/notifications/domain/notificationView";

function notification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "n1",
    user_id: "user",
    actor_id: "ana",
    type: "shared_expense.created",
    category: "shared_expenses",
    title: "Ana te kibeó",
    body: "Te pasó un cobro.",
    url: "/friends/expenses/e1",
    data: { expenseId: "e1", shareId: "s1" },
    tag: "tag",
    dedupe_key: "key",
    read_at: null,
    created_at: "2026-12-21T12:00:00Z",
    ...overrides,
  };
}

const groups: NotificationGroup[] = [
  {
    period: "today",
    label: "Hoy",
    items: [
      notification({ id: "a" }),
      notification({
        id: "b",
        type: "settlement.requested",
        category: "payments",
        data: { settlementId: "st1" },
      }),
    ],
  },
  {
    period: "week",
    label: "Esta semana",
    items: [
      notification({
        id: "c",
        type: "release.published",
        category: "releases",
        read_at: "2026-12-20T10:00:00Z",
      }),
    ],
  },
];

describe("filterNotificationGroups", () => {
  it("todas deja los grupos como están", () => {
    expect(filterNotificationGroups(groups, "all")).toEqual(groups);
  });

  it("sin leer quita las leídas y los grupos vacíos", () => {
    const result = filterNotificationGroups(groups, "unread");
    expect(result).toHaveLength(1);
    expect(result[0].items.map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("sin leer respeta las que se leyeron recién en el cliente", () => {
    const result = filterNotificationGroups(groups, "unread", new Set(["a"]));
    expect(result[0].items.map((item) => item.id)).toEqual(["b"]);
  });

  it("filtra por categoría", () => {
    expect(
      filterNotificationGroups(groups, "payments").flatMap((g) => g.items.map((i) => i.id)),
    ).toEqual(["b"]);
    expect(
      filterNotificationGroups(groups, "shared_expenses").flatMap((g) =>
        g.items.map((i) => i.id),
      ),
    ).toEqual(["a"]);
  });
});

describe("countUnread", () => {
  it("cuenta las no leídas menos las leídas en el cliente", () => {
    expect(countUnread(groups)).toBe(2);
    expect(countUnread(groups, new Set(["b"]))).toBe(1);
  });
});

describe("notificationHref", () => {
  it("acepta rutas internas", () => {
    expect(notificationHref(notification())).toBe("/friends/expenses/e1");
  });

  it("descarta rutas externas o vacías", () => {
    expect(notificationHref(notification({ url: "https://evil.example" }))).toBe(
      "/notifications",
    );
    expect(notificationHref(notification({ url: "//evil.example" }))).toBe("/notifications");
    expect(notificationHref(notification({ url: "" }))).toBe("/notifications");
  });
});

describe("ids de contexto", () => {
  it("lee el pago pendiente solo en settlement.requested", () => {
    expect(pendingSettlementId(groups[0].items[1])).toBe("st1");
    expect(pendingSettlementId(groups[0].items[0])).toBeNull();
  });

  it("lee el gasto solo en cobros compartidos", () => {
    expect(notificationExpenseId(groups[0].items[0])).toBe("e1");
    expect(notificationExpenseId(groups[0].items[1])).toBeNull();
  });

  it("elige el texto del botón según el tipo", () => {
    expect(notificationActionLabel(groups[0].items[0])).toBe("Ver el cobro");
    expect(notificationActionLabel(groups[1].items[0])).toBe("Ver las novedades");
  });
});
