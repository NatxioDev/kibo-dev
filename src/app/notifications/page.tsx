import { PageHeader } from "@/components/PageHeader";
import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/motion/Reveal";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { ListNotifications } from "@/features/notifications/application/ListNotifications.application";
import { MarkAllReadButton } from "@/features/notifications/components/MarkAllReadButton";
import { NotificationCenter } from "@/features/notifications/components/NotificationCenter";
import type { PendingSettlementView } from "@/features/notifications/components/SettlementQuickActions";
import { formatNotificationTime } from "@/features/notifications/domain/formatNotificationTime";
import { friendName } from "@/features/friends/components/FriendRow";

const PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 300;

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ limit?: string }>;
}) {
  const { limit: rawLimit } = await searchParams;
  const parsed = Number(rawLimit);
  const limit = Number.isFinite(parsed)
    ? Math.min(Math.max(parsed, PAGE_SIZE), MAX_PAGE_SIZE)
    : PAGE_SIZE;

  const { notificationRepository, splitRepository } = await createServerDependencies();
  const [result, pendingPayments] = await Promise.all([
    new ListNotifications(notificationRepository).execute(limit),
    splitRepository.listPendingPayments(),
  ]);

  if (!result.success) {
    return (
      <PageShell>
        <Reveal>
          <PageHeader
            back={{ href: "/", label: "Inicio" }}
            title="Notificaciones"
          />
        </Reveal>
        <Reveal>
          <Alert>{result.error}</Alert>
        </Reveal>
      </PageShell>
    );
  }

  const groups = result.data;
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const hasMore = total >= limit;

  const now = new Date();
  const timeLabels: Record<string, string> = {};
  for (const group of groups) {
    for (const item of group.items) {
      timeLabels[item.id] = formatNotificationTime(item.created_at, now);
    }
  }

  // Solo los pagos que el usuario todavía tiene que confirmar o rechazar.
  const pendingSettlements: Record<string, PendingSettlementView> = {};
  if (pendingPayments.success) {
    for (const payment of pendingPayments.data) {
      if (payment.role !== "creditor") continue;
      pendingSettlements[payment.id] = {
        id: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        counterpartyName: friendName(payment.counterparty),
      };
    }
  }

  return (
    <PageShell>
      <Reveal>
        <PageHeader
          back={{ href: "/", label: "Inicio" }}
          title="Notificaciones"
          actions={total > 0 ? <MarkAllReadButton /> : null}
        />
      </Reveal>

      <NotificationCenter
        groups={groups}
        timeLabels={timeLabels}
        pendingSettlements={pendingSettlements}
      />

      {hasMore ? (
        <Reveal>
          <div className="flex justify-center">
            <Button href={`/notifications?limit=${limit + PAGE_SIZE}`} variant="secondary" size="sm">
              Ver más
            </Button>
          </div>
        </Reveal>
      ) : null}
    </PageShell>
  );
}
