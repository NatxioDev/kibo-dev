import type { CurrencyCode } from "@/core/domain/value-objects";
import { isGuestId, normalizeGuestName } from "@/features/splits/domain/guests";
import type { ResolvedSplit, SplitDraft } from "@/features/splits/domain/models";
import {
  fromCents,
  sharesMatchTotal,
  splitEqual,
  toCents,
} from "@/features/splits/domain/splitAmount";

type ResolveInput = {
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  merchant: string | null;
  description: string | null;
  categoryId: string | null;
  paymentMethodId: string | null;
  draft: SplitDraft;
};

export function resolveSplitDraft(
  input: ResolveInput,
): { ok: true; split: ResolvedSplit } | { ok: false; error: string } {
  const friendIds = [...new Set(input.draft.friendIds)];
  if (friendIds.length === 0) {
    return { ok: false, error: "Elige al menos una persona." };
  }
  if (friendIds.length > 30) {
    return { ok: false, error: "Puedes dividir con hasta 30 personas." };
  }

  const guestNames = new Map(
    (input.draft.guests ?? []).map((guest) => [guest.id, normalizeGuestName(guest.name)]),
  );
  const seenNames = new Set<string>();
  for (const id of friendIds.filter(isGuestId)) {
    const name = guestNames.get(id);
    if (!name) return { ok: false, error: "Cada invitado necesita un nombre." };
    const key = name.toLowerCase();
    if (seenNames.has(key)) {
      return {
        ok: false,
        error: `Hay dos invitados con el nombre ${name}. Agrega algo para distinguirlos.`,
      };
    }
    seenNames.add(key);
  }

  let payerAmount = 0;
  let participants: { userId: string; amount: number }[] = [];

  if (input.draft.mode === "equal") {
    const split = splitEqual(
      input.totalAmount,
      friendIds.length,
      input.draft.payerConsumes,
    );
    payerAmount = fromCents(split.payerCents);
    participants = friendIds.map((userId, index) => ({
      userId,
      amount: fromCents(split.friendCents[index] ?? 0),
    }));
  } else {
    const amounts = new Map(
      input.draft.friendAmounts.map((item) => [item.userId, item.amount]),
    );
    payerAmount = input.draft.payerConsumes ? input.draft.payerAmount : 0;
    participants = friendIds.map((userId) => ({
      userId,
      amount: amounts.get(userId) ?? 0,
    }));
  }

  if (input.draft.payerConsumes && toCents(payerAmount) <= 0) {
    return {
      ok: false,
      error: "Si también consumiste, tu parte tiene que ser mayor que 0.",
    };
  }

  if (participants.some((item) => toCents(item.amount) <= 0)) {
    return {
      ok: false,
      error: "Cada persona tiene que tener un monto mayor que 0. Ajusta el reparto.",
    };
  }

  if (
    !sharesMatchTotal(
      input.totalAmount,
      payerAmount,
      participants.map((item) => item.amount),
    )
  ) {
    return {
      ok: false,
      error: "La suma de las partes tiene que ser el total. Revisa los montos.",
    };
  }

  return {
    ok: true,
    split: {
      totalAmount: input.totalAmount,
      currency: input.currency,
      date: input.date,
      merchant: input.merchant,
      description: input.description,
      payerConsumes: input.draft.payerConsumes,
      payerAmount,
      categoryId: input.categoryId,
      paymentMethodId: input.paymentMethodId,
      participants: participants.filter((item) => !isGuestId(item.userId)),
      guests: participants
        .filter((item) => isGuestId(item.userId))
        .map((item) => ({ name: guestNames.get(item.userId) ?? "", amount: item.amount })),
    },
  };
}

export function sameSplitAmounts(
  current: {
    totalAmount: number;
    currency: CurrencyCode;
    payerConsumes: boolean;
    payerAmount: number;
    participants: { userId: string; amount: number }[];
    guests?: { name: string; amount: number }[];
  },
  next: ResolvedSplit,
): boolean {
  if (current.currency !== next.currency) return false;
  if (toCents(current.totalAmount) !== toCents(next.totalAmount)) return false;
  if (current.payerConsumes !== next.payerConsumes) return false;
  if (toCents(current.payerAmount) !== toCents(next.payerAmount)) return false;
  if (current.participants.length !== next.participants.length) return false;
  const amounts = new Map(
    current.participants.map((item) => [item.userId, toCents(item.amount)]),
  );
  const sameFriends = next.participants.every(
    (item) => amounts.get(item.userId) === toCents(item.amount),
  );
  if (!sameFriends) return false;

  const currentGuests = current.guests ?? [];
  const nextGuests = next.guests ?? [];
  if (currentGuests.length !== nextGuests.length) return false;
  const guestAmounts = new Map(
    currentGuests.map((item) => [item.name.toLowerCase(), toCents(item.amount)]),
  );
  return nextGuests.every(
    (item) => guestAmounts.get(item.name.toLowerCase()) === toCents(item.amount),
  );
}
