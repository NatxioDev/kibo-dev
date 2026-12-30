import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { KiboScene } from "@/components/mascot/KiboScene";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { ListCategories } from "@/features/categories/application/ListCategories.application";
import { friendName } from "@/features/friends/components/FriendRow";
import { ExpenseBreakdownCard } from "@/features/splits/components/ExpenseBreakdownCard";
import { GuestCollectCard } from "@/features/splits/components/GuestCollectCard";
import { UnclassifiedInbox } from "@/features/splits/components/UnclassifiedInbox";
import {
  buildExpenseBreakdown,
  type ExpenseBreakdown,
} from "@/features/splits/domain/expenseBreakdown";
import type { ExpenseGuest } from "@/features/splits/domain/guests";
import { toCents } from "@/features/splits/domain/splitAmount";
import { SupabaseGuestShareRepository } from "@/features/splits/infrastructure/supabase/SupabaseGuestShare.repository";
import { createClient } from "@/lib/supabase/server";
import type {
  AttentionShare,
  ExpenseDependent,
  SharedExpenseDetail,
} from "@/features/splits/domain/models";
import {
  formatMoneyAmount,
  formatTransactionDate,
} from "@/features/transactions/components/formatters";
import type { Category } from "@/features/transactions/domain/models";

export const metadata = {
  robots: { index: false, follow: false },
};

type SharedExpensePageProps = {
  params: Promise<{ expenseId: string }>;
};

export default async function SharedExpensePage({ params }: SharedExpensePageProps) {
  const { expenseId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(expenseId)) notFound();

  const { splitRepository, categoryRepository, paymentQrRepository } =
    await createServerDependencies();
  const result = await splitRepository.shareDetail(expenseId);
  if (!result.success) notFound();

  const detail = result.data;
  const payerName = friendName(detail.payer);
  const isDebtor = detail.role === "debtor";

  const needsAttention =
    isDebtor &&
    (detail.shareStatus === "pending" || detail.shareStatus === "disputed");
  const attention: AttentionShare[] = needsAttention
    ? [
        {
          id: detail.shareId,
          amount: detail.myAmount,
          currency: detail.currency,
          status: detail.shareStatus === "disputed" ? "disputed" : "pending",
          categoryNameSnapshot: detail.categoryNameSnapshot,
          role: detail.shareStatus === "disputed" ? "mine" : "classify",
          date: detail.date,
          merchant: detail.merchant,
          description: detail.description,
          counterpart: detail.payer,
        },
      ]
    : [];

  // Invitados sin cuenta (KIBO-182): solo quien pagó los ve.
  let guests: ExpenseGuest[] = [];
  let hasPaymentQr = false;
  // Quién consumió qué: solo quien pagó, que es quien ve a todos (invitados incluidos).
  let breakdown: ExpenseBreakdown | null = null;
  let payerDisplayName = payerName;
  if (!isDebtor) {
    const [listed, qr, snapshot] = await Promise.all([
      new SupabaseGuestShareRepository(await createClient()).listForExpense(expenseId),
      paymentQrRepository.getForViewer(detail.payer.id),
      detail.expenseStatus === "active"
        ? splitRepository.expenseItems(expenseId)
        : Promise.resolve(null),
    ]);
    guests = listed.success ? listed.data : [];
    hasPaymentQr = qr.success && qr.data.access && qr.data.image !== null;

    if (snapshot?.success && listed.success) {
      const me = snapshot.data.shares.find((share) => share.userId === detail.payer.id);
      if (me) payerDisplayName = friendName(me.profile);
      const built = buildExpenseBreakdown({
        payerId: detail.payer.id,
        meId: detail.payer.id,
        totalCents: toCents(detail.totalAmount),
        shares: snapshot.data.shares.map((share) => ({
          userId: share.userId,
          name: friendName(share.profile),
          amountCents: toCents(share.amount),
          consumes: share.consumes,
        })),
        guests: guests.map((guest) => ({
          id: guest.id,
          name: guest.name,
          amountCents: toCents(guest.amount),
          status: guest.status,
          claimedBy: guest.claimedBy,
        })),
        items: snapshot.data.items.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          lineTotalCents: toCents(item.lineTotal),
          claims: item.claims,
        })),
        adjustments: snapshot.data.adjustments,
        dependents: snapshot.data.dependents.map((dependent) => ({
          id: dependent.id,
          name: dependent.name,
          amountCents: toCents(dependent.amount),
          responsibleUserId: dependent.responsibleUserId,
          responsibleGuestId: dependent.responsibleGuestId,
        })),
      });
      // Con una sola persona no hay nada que repartir ni mandar.
      breakdown = built.people.length > 1 ? built : null;
    }
  }

  // Niños a cargo de quien mira (quien pagó los ve en el resumen).
  let myDependents: ExpenseDependent[] = [];
  if (isDebtor) {
    const listed = await splitRepository.expenseDependents(expenseId);
    myDependents = listed.success ? listed.data : [];
  }

  let categories: Category[] = [];
  if (attention.length > 0) {
    const listed = await new ListCategories(categoryRepository).execute();
    categories = listed.success
      ? listed.data.filter((category) => category.type === "EXPENSE" && category.is_active)
      : [];
  }

  const title =
    detail.merchant?.trim() || detail.description?.trim() || "Gasto compartido";

  return (
    <PageShell>
      <Reveal>
        <PageHeader
          back={
            isDebtor
              ? { href: `/friends/${detail.payer.id}`, label: payerName }
              : { href: "/friends/expenses", label: "Gastos compartidos" }
          }
          title={title}
          description={formatTransactionDate(detail.date)}
          actions={
            isDebtor ? (
              detail.shareStatus === "pending" ? (
                <KiboScene scene="te-kibearon" size={52} className="mr-3" />
              ) : null
            ) : (
              <Button
                href={`/friends/expenses/${expenseId}/edit`}
                size="sm"
                variant="secondary"
              >
                Editar
              </Button>
            )
          }
        />
      </Reveal>

      <Reveal>
        <dl className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <Row
            label="Tu parte"
            value={formatMoneyAmount(detail.myAmount, detail.currency)}
            emphasis
          />
          {myDependents.length > 0 ? (
            <Row
              label="Incluye a"
              value={myDependents
                .map(
                  (dependent) =>
                    `${dependent.name} (${formatMoneyAmount(dependent.amount, detail.currency)})`,
                )
                .join(", ")}
            />
          ) : null}
          <Row
            label="Total del gasto"
            value={formatMoneyAmount(detail.totalAmount, detail.currency)}
          />
          <Row label="Pagó" value={isDebtor ? payerName : "Tú"} />
          <Row label="Estado" value={statusLabel(detail)} />
          {detail.description && detail.merchant ? (
            <Row label="Nota" value={detail.description} />
          ) : null}
        </dl>
      </Reveal>

      {breakdown ? (
        <Reveal>
          <ExpenseBreakdownCard
            breakdown={breakdown}
            title={title}
            dateLabel={formatTransactionDate(detail.date)}
            payerName={payerDisplayName}
            currency={detail.currency}
          />
        </Reveal>
      ) : null}

      {guests.length > 0 ? (
        <Reveal>
          <GuestCollectCard
            expenseId={expenseId}
            merchant={detail.merchant}
            guests={guests}
            hasPaymentQr={hasPaymentQr}
            expenseActive={detail.expenseStatus === "active"}
          />
        </Reveal>
      ) : null}

      {attention.length > 0 ? (
        <Reveal>
          <UnclassifiedInbox items={attention} categories={categories} />
        </Reveal>
      ) : null}
    </PageShell>
  );
}

function statusLabel(detail: SharedExpenseDetail): string {
  if (detail.expenseStatus === "voided" || detail.shareStatus === "voided") {
    return "Eliminado";
  }
  if (detail.shareStatus === "disputed") return "En disputa";
  if (detail.shareStatus === "pending") return "Para revisar";
  return "Aceptado";
}

function Row({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={
          emphasis
            ? "text-right font-display text-xl font-extrabold tabular-nums text-foreground"
            : "text-right text-sm font-semibold text-pretty text-foreground"
        }
      >
        {value}
      </dd>
    </div>
  );
}
