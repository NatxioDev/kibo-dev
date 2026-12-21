"use client";

import type { CurrencyCode } from "@/core/domain/value-objects";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import type { ItemizedDraft } from "@/features/splits/domain/itemizedPayload";
import { computeItemizedSplit } from "@/features/splits/domain/itemizedSplit";
import { fromCents } from "@/features/splits/domain/splitAmount";
import { splitPeopleLabel } from "@/features/splits/domain/splitCopy";
import { PAYER_ID } from "@/features/splits/domain/ticketDraft";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type ItemizedSplitRowProps = {
  draft: ItemizedDraft;
  friends: FriendProfile[];
  currency: CurrencyCode;
  disabled?: boolean;
  onEdit: () => void;
  onRemove: () => void;
};

/** Resumen del reparto por productos debajo del monto, con editar y quitar. */
export function ItemizedSplitRow({
  draft,
  friends,
  currency,
  disabled = false,
  onEdit,
  onRemove,
}: ItemizedSplitRowProps) {
  const result = computeItemizedSplit(draft);
  const names = draft.participantIds
    .filter((id) => id !== PAYER_ID)
    .map((id) => {
      const friend = friends.find((item) => item.id === id);
      return friend ? friendName(friend) : "Alguien";
    });
  const owed = result.success
    ? result.data.participants.filter((p) => p.participantId !== PAYER_ID)
    : [];
  const owedCents = owed.reduce((acc, p) => acc + p.totalCents, 0);
  // Igual que el botón de guardar: "te debe" si una sola persona debe algo.
  const debtors = owed.filter((p) => p.totalCents > 0).length;
  const products = draft.lines.length;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onEdit}
        disabled={disabled}
        aria-haspopup="dialog"
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl px-1 py-1.5 text-left transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60"
      >
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-foreground text-background"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
            <path d="M9 8h6M9 12h6M9 16h3" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-semibold text-foreground">
            {splitPeopleLabel(names)} · por productos
          </span>
          <span className="mt-0.5 block truncate text-sm font-semibold text-income tabular-nums">
            {products} {products === 1 ? "producto" : "productos"} · {debtors === 1 ? "te debe" : "te deben"}{" "}
            {formatMoneyAmount(fromCents(owedCents), currency)}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-muted-foreground">Editar</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-muted-foreground underline disabled:opacity-60"
      >
        Quitar
      </button>
    </div>
  );
}
