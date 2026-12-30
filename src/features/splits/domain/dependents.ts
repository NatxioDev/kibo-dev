import { isGuestId, type DraftGuest } from "./guests";

/**
 * Niños a cargo de un adulto. En el formulario son invitados sin cuenta con
 * `responsibleId`: consumen y tienen su parte como cualquiera, pero al guardar
 * esa parte se suma a la del adulto que paga por ellos (quien pagó, un amigo o
 * un invitado). No reciben link ni deuda propia.
 *
 * No depende de React ni de Supabase.
 */

/** Quien paga por un niño, como lo guarda la base. */
export type DependentResponsible =
  | { kind: "payer" }
  | { kind: "user"; userId: string }
  /** Posición del invitado entre los invitados que se guardan, desde 0. */
  | { kind: "guest"; guestIndex: number };

export type ResolvedDependent = {
  name: string;
  amount: number;
  responsible: DependentResponsible;
  /** Solo en el reparto por productos: posición del producto (desde 0) y unidades. */
  claims?: { itemIndex: number; weight: number }[];
};

export function isDependent(guest: Pick<DraftGuest, "responsibleId">): boolean {
  return Boolean(guest.responsibleId);
}

/**
 * Niño → adulto que paga por él, solo para los niños que están en el reparto.
 * El adulto tiene que ser quien pagó o alguien del reparto que no sea otro niño.
 */
export function dependentOwners(
  guests: DraftGuest[] | undefined,
  participantIds: string[],
  payerKey: string,
): { ok: true; owners: Map<string, string> } | { ok: false; error: string } {
  const inSplit = new Set(participantIds);
  const kids = (guests ?? []).filter((guest) => isDependent(guest) && inSplit.has(guest.id));
  const kidIds = new Set(kids.map((kid) => kid.id));
  const owners = new Map<string, string>();
  for (const kid of kids) {
    const owner = kid.responsibleId ?? "";
    const valid = owner === payerKey || (inSplit.has(owner) && !kidIds.has(owner));
    if (!valid) return { ok: false, error: `Elige quién paga por ${kid.name}.` };
    owners.set(kid.id, owner);
  }
  return { ok: true, owners };
}

/** Suma la parte de cada niño a la de su adulto. Los niños salen del mapa. */
export function foldDependentCents(
  cents: Map<string, number>,
  owners: Map<string, string>,
): Map<string, number> {
  const next = new Map(cents);
  for (const [kid, owner] of owners) {
    const kidCents = next.get(kid) ?? 0;
    next.set(owner, (next.get(owner) ?? 0) + kidCents);
    next.delete(kid);
  }
  return next;
}

/**
 * Cómo se guarda el adulto de un niño. `savedGuestIds` son los invitados que
 * se guardan, en el orden en que se mandan a la base.
 */
export function responsibleFor(
  ownerId: string,
  payerKey: string,
  savedGuestIds: string[],
): DependentResponsible | null {
  if (ownerId === payerKey) return { kind: "payer" };
  if (isGuestId(ownerId)) {
    const guestIndex = savedGuestIds.indexOf(ownerId);
    return guestIndex >= 0 ? { kind: "guest", guestIndex } : null;
  }
  return { kind: "user", userId: ownerId };
}

/** Lo que manda el servidor a create_shared_expense_with_dependents. */
export function dependentsRpcPayload(
  dependents: ResolvedDependent[],
  payerUserId: string,
): {
  name: string;
  amount: number;
  responsible:
    | { kind: "payer" }
    | { kind: "user"; user_id: string }
    | { kind: "guest"; guest_index: number };
  claims: { item_index: number; weight: number }[];
}[] {
  return dependents.map((dependent) => ({
    name: dependent.name,
    amount: dependent.amount,
    responsible:
      dependent.responsible.kind === "payer"
        ? { kind: "payer" }
        : dependent.responsible.kind === "user"
          ? dependent.responsible.userId === payerUserId
            ? { kind: "payer" }
            : { kind: "user", user_id: dependent.responsible.userId }
          : { kind: "guest", guest_index: dependent.responsible.guestIndex },
    claims: (dependent.claims ?? []).map((claim) => ({
      item_index: claim.itemIndex,
      weight: claim.weight,
    })),
  }));
}

/** "Paga Clau", "Pagas tú": quién paga por un niño, en las filas del reparto. */
export function responsibleLabel(ownerName: string | null, ownerIsMe: boolean): string {
  if (ownerIsMe) return "Pagas tú";
  return ownerName ? `Paga ${ownerName}` : "Elige quién paga";
}

/**
 * Lo que te deben, sin los niños que están a tu cargo: su parte la pones tú.
 * `friends` son las partes del reparto por persona, en centavos.
 */
export function owedWithoutMyDependents(
  owedCents: number,
  friends: { id: string; cents: number }[],
  guests: DraftGuest[] | undefined,
  payerKey: string,
): number {
  const mine = new Set(
    (guests ?? []).filter((guest) => guest.responsibleId === payerKey).map((guest) => guest.id),
  );
  return friends.reduce((acc, item) => (mine.has(item.id) ? acc - item.cents : acc), owedCents);
}

/**
 * Cuando alguien sale del reparto, los niños que estaban a su cargo pasan a
 * quien pagó, para que nunca queden sin adulto.
 */
export function reassignDependents(
  guests: DraftGuest[],
  removedId: string,
  payerKey: string,
): DraftGuest[] {
  return guests.map((guest) =>
    guest.responsibleId === removedId ? { ...guest, responsibleId: payerKey } : guest,
  );
}
