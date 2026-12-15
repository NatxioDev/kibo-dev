import Link from "next/link";
import { Pressable } from "@/components/motion/Pressable";
import { Card } from "@/components/ui/Card";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import { ProfileAvatar } from "@/features/profile/components/ProfileAvatar";
import type { AttentionShare } from "@/features/splits/domain/models";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type HomeAttentionProps = {
  items: AttentionShare[];
  pendingPayments: number;
};

/** Filas que entran en el home; el resto queda en Amigos. */
const MAX_ROWS = 3;

export type AttentionRow = {
  key: string;
  /** `null` para la fila de pagos, que no es de una persona. */
  profile: FriendProfile | null;
  title: string;
  subtitle: string;
  amount: string | null;
  action: string;
  href: string;
};

function shareRow(item: AttentionShare): AttentionRow {
  const friend = friendName(item.counterpart);
  const what = item.merchant?.trim() || item.description?.trim() || "un gasto";
  const amount = formatMoneyAmount(item.amount, item.currency);

  if (item.role === "classify") {
    return {
      key: item.id,
      profile: item.counterpart,
      title: what,
      subtitle: `${friend} lo compartió contigo`,
      amount,
      action: "Clasificar",
      href: "/friends#inbox-title",
    };
  }
  if (item.role === "mine") {
    return {
      key: item.id,
      profile: item.counterpart,
      title: what,
      subtitle: `Dijiste que no es tuyo · ${friend}`,
      amount,
      action: "Revisar",
      href: "/friends",
    };
  }
  return {
    key: item.id,
    profile: item.counterpart,
    title: what,
    subtitle: `${friend} dice que no es suyo`,
    amount,
    action: "Ver",
    href: "/friends",
  };
}

export function buildAttentionRows(
  items: AttentionShare[],
  pendingPayments: number,
): AttentionRow[] {
  const rows: AttentionRow[] = [];
  if (pendingPayments > 0) {
    rows.push({
      key: "payments",
      profile: null,
      title:
        pendingPayments === 1
          ? "1 pago por confirmar"
          : `${pendingPayments} pagos por confirmar`,
      subtitle: "Alguien te pagó y falta confirmarlo",
      amount: null,
      action: "Confirmar",
      href: "/friends/payments",
    });
  }
  // Primero lo que el usuario tiene que clasificar, después las disputas.
  const order = { classify: 0, mine: 1, payer: 2 } as const;
  const shares = [...items].sort((a, b) => order[a.role] - order[b.role]);
  return [...rows, ...shares.map(shareRow)];
}

export function HomeAttention({ items, pendingPayments }: HomeAttentionProps) {
  const rows = buildAttentionRows(items, pendingPayments);
  if (rows.length === 0) return null;

  const visible = rows.slice(0, MAX_ROWS);
  const hidden = rows.length - visible.length;

  return (
    <Card as="section" className="flex flex-col gap-2 px-5 py-5" aria-labelledby="home-attention-title">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="home-attention-title"
          className="font-display text-xl font-bold tracking-[-0.03em] text-foreground"
        >
          Para revisar
          <span className="ml-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-expense px-1.5 align-middle font-sans text-xs font-bold text-white tabular-nums">
            {rows.length}
          </span>
        </h2>
        {hidden > 0 ? (
          <Link
            href="/friends"
            className="text-sm font-medium text-primary hover:opacity-80"
          >
            Ver todo →
          </Link>
        ) : null}
      </div>

      <ul className="-mx-2 flex flex-col">
        {visible.map((row) => (
          <li key={row.key}>
            <Pressable>
              <Link
                href={row.href}
                className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-surface-muted"
              >
                {row.profile ? (
                  <ProfileAvatar
                    avatarUrl={row.profile.avatar_url}
                    name={friendName(row.profile)}
                    size={40}
                    className="shrink-0"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-lg"
                  >
                    💸
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {row.amount ? `${row.amount} · ${row.subtitle}` : row.subtitle}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                  {row.action}
                </span>
              </Link>
            </Pressable>
          </li>
        ))}
      </ul>
    </Card>
  );
}
