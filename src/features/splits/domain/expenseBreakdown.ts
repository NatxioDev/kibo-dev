import type { GuestStatus } from "./guests";
import { allocateByWeights, type AdjustmentKind } from "./itemizedSplit";

/**
 * "Quién consumió qué": el resumen de un gasto compartido, persona por persona,
 * pensado para sacarle una captura y mandarla al grupo.
 *
 * Lo que debe cada persona sale de su parte guardada (shares o invitados). Los
 * productos solo explican cómo se llegó a ese monto: se vuelven a repartir con
 * el mismo motor que se usó al crear el gasto, y la diferencia con la parte
 * guardada es la propina, el cubierto o el descuento que le tocó.
 *
 * No depende de React ni de Supabase.
 */

export type BreakdownShareInput = {
  userId: string;
  name: string;
  amountCents: number;
  consumes: boolean;
};

export type BreakdownGuestInput = {
  id: string;
  name: string;
  amountCents: number;
  status: GuestStatus;
  /** Si el invitado se unió a Kibo, su parte ya es una share de esa cuenta. */
  claimedBy: string | null;
};

export type BreakdownItemInput = {
  id: string;
  name: string;
  quantity: number;
  lineTotalCents: number;
  claims: {
    userId?: string | null;
    guestId?: string | null;
    dependentId?: string | null;
    weight: number;
  }[];
};

/** Un niño a cargo: su parte guardada ya está sumada a la de su adulto. */
export type BreakdownDependentInput = {
  id: string;
  name: string;
  amountCents: number;
  responsibleUserId: string | null;
  responsibleGuestId: string | null;
};

export type BreakdownAdjustmentInput = {
  kind: AdjustmentKind;
  isPercent: boolean;
  /** Con porcentaje, centésimas de punto (1000 = 10 %). */
  value: number;
};

export type BreakdownInput = {
  payerId: string;
  meId: string;
  totalCents: number;
  shares: BreakdownShareInput[];
  guests: BreakdownGuestInput[];
  items: BreakdownItemInput[];
  adjustments: BreakdownAdjustmentInput[];
  dependents?: BreakdownDependentInput[];
};

export type BreakdownLine = { label: string; amountCents: number };

export type BreakdownPerson = {
  key: string;
  name: string;
  role: "payer" | "friend" | "guest" | "child";
  isMe: boolean;
  /** Lo suyo. En un adulto con niños a cargo, sin la parte de los niños. */
  totalCents: number;
  /** Adulto con niños a cargo: lo que paga en total, lo suyo más lo de ellos. */
  paysCents: number;
  /** Niño a cargo: nombre de quien paga por él. */
  responsibleName: string | null;
  /** Adulto con niños a cargo: sus nombres. */
  dependentNames: string[];
  /** Productos que consumió. Vacío si el gasto no tiene productos. */
  lines: BreakdownLine[];
  /** Propina, cubierto o descuento que le tocó (puede ser negativo). */
  adjustmentsCents: number;
  /** Solo invitados sin cuenta: si ya pagaron. */
  guestStatus: GuestStatus | null;
};

export type ExpenseBreakdown = {
  /** items: por productos; equal: partes iguales; amounts: por montos. */
  mode: "items" | "equal" | "amounts";
  people: BreakdownPerson[];
  totalCents: number;
  /** "Propina 10 %", "Descuento"... null si no hay ajustes. */
  adjustmentsLabel: string | null;
  adjustmentsTotalCents: number;
};

const ADJUSTMENT_NAMES: Record<AdjustmentKind, string> = {
  tip: "Propina",
  service: "Servicio",
  cover: "Cubierto",
  discount: "Descuento",
  tax: "Impuestos",
  other: "Otros cargos",
};

const userKey = (id: string) => `user:${id}`;
const guestKey = (id: string) => `guest:${id}`;
const dependentKey = (id: string) => `child:${id}`;

function formatQuantity(quantity: number): string {
  return Number.isInteger(quantity)
    ? String(quantity)
    : String(Number(quantity.toFixed(3))).replace(".", ",");
}

function formatPercent(basisPoints: number): string {
  const percent = basisPoints / 100;
  const text = Number.isInteger(percent)
    ? String(percent)
    : String(Number(percent.toFixed(2))).replace(".", ",");
  return `${text} %`;
}

/** "Limonada", "2 × Cerveza", "Pique macho · compartido entre 2"... */
export function itemLineLabel(
  name: string,
  quantity: number,
  weight: number,
  weights: number[],
): string {
  const total = weights.reduce((acc, w) => acc + w, 0);
  if (weights.length <= 1) {
    return quantity === 1 ? name : `${formatQuantity(quantity)} × ${name}`;
  }
  if (Number.isInteger(quantity) && total === quantity) {
    return `${weight} × ${name}`;
  }
  if (weights.every((w) => w === weights[0])) {
    const what = quantity === 1 ? name : `${formatQuantity(quantity)} × ${name}`;
    return `${what} · compartido entre ${weights.length}`;
  }
  return `${name} · ${weight} de ${total} partes`;
}

export function adjustmentsLabel(adjustments: BreakdownAdjustmentInput[]): string | null {
  if (adjustments.length === 0) return null;
  const kinds = [...new Set(adjustments.map((adj) => adj.kind))];
  if (kinds.length === 1) {
    const name = ADJUSTMENT_NAMES[kinds[0]];
    const only = adjustments.length === 1 ? adjustments[0] : null;
    return only?.isPercent ? `${name} ${formatPercent(only.value)}` : name;
  }
  return kinds.includes("tip") ? "Propina y otros cargos" : "Ajustes";
}

export function buildExpenseBreakdown(input: BreakdownInput): ExpenseBreakdown {
  const payerKey = userKey(input.payerId);
  const claimedGuests = new Map<string, string>();
  for (const guest of input.guests) {
    if (guest.status === "claimed" && guest.claimedBy) {
      claimedGuests.set(guest.id, guest.claimedBy);
    }
  }

  const keyOfGuest = (guestId: string): string => {
    const claimedBy = claimedGuests.get(guestId);
    return claimedBy ? userKey(claimedBy) : guestKey(guestId);
  };
  const keyOfClaim = (claim: BreakdownItemInput["claims"][number]): string | null => {
    if (claim.userId) return userKey(claim.userId);
    if (claim.guestId) return keyOfGuest(claim.guestId);
    if (claim.dependentId) return dependentKey(claim.dependentId);
    return null;
  };

  const hasItems = input.items.length > 0;
  const withItems = new Set<string>();
  if (hasItems) {
    for (const item of input.items) {
      for (const claim of item.claims) {
        const key = keyOfClaim(claim);
        if (key) withItems.add(key);
      }
    }
  }

  const people: BreakdownPerson[] = [];
  const others: BreakdownPerson[] = [];
  for (const share of input.shares) {
    const key = userKey(share.userId);
    const isPayer = share.userId === input.payerId;
    // Quien pagó y no consumió no aparece, salvo que tenga productos.
    if (isPayer && !share.consumes && share.amountCents === 0 && !withItems.has(key)) continue;
    const person: BreakdownPerson = {
      key,
      name: share.name,
      role: isPayer ? "payer" : "friend",
      isMe: share.userId === input.meId,
      totalCents: share.amountCents,
      paysCents: share.amountCents,
      responsibleName: null,
      dependentNames: [],
      lines: [],
      adjustmentsCents: 0,
      guestStatus: null,
    };
    if (isPayer) people.push(person);
    else others.push(person);
  }
  others.sort((a, b) => a.name.localeCompare(b.name, "es"));
  people.push(...others);

  for (const guest of input.guests) {
    if (guest.status === "claimed" || guest.status === "voided") continue;
    people.push({
      key: guestKey(guest.id),
      name: guest.name,
      role: "guest",
      isMe: false,
      totalCents: guest.amountCents,
      paysCents: guest.amountCents,
      responsibleName: null,
      dependentNames: [],
      lines: [],
      adjustmentsCents: 0,
      guestStatus: guest.status,
    });
  }

  // Niños a cargo: van justo después de su adulto, y su parte sale de la de él.
  for (const dependent of input.dependents ?? []) {
    const ownerKey = dependent.responsibleUserId
      ? userKey(dependent.responsibleUserId)
      : dependent.responsibleGuestId
        ? keyOfGuest(dependent.responsibleGuestId)
        : null;
    const ownerIndex = ownerKey ? people.findIndex((person) => person.key === ownerKey) : -1;
    const owner = ownerIndex >= 0 ? people[ownerIndex] : null;
    const child: BreakdownPerson = {
      key: dependentKey(dependent.id),
      name: dependent.name,
      role: "child",
      isMe: false,
      totalCents: dependent.amountCents,
      paysCents: 0,
      responsibleName: owner?.name ?? null,
      dependentNames: [],
      lines: [],
      adjustmentsCents: 0,
      guestStatus: null,
    };
    if (owner) {
      owner.totalCents -= dependent.amountCents;
      owner.dependentNames.push(dependent.name);
      let at = ownerIndex + 1;
      while (at < people.length && people[at].role === "child") at += 1;
      people.splice(at, 0, child);
    } else {
      people.push(child);
    }
  }
  // Quien pagó solo por sus niños no tiene parte propia que mostrar.
  for (let index = people.length - 1; index >= 0; index -= 1) {
    const person = people[index];
    if (
      person.role === "payer" &&
      person.dependentNames.length > 0 &&
      person.totalCents <= 0 &&
      !withItems.has(person.key)
    ) {
      people.splice(index, 1);
    }
  }

  const byKey = new Map(people.map((person) => [person.key, person]));
  const sumCents = people.reduce((acc, person) => acc + person.totalCents, 0);

  if (hasItems) {
    const consumed = new Map<string, number>();
    for (const item of input.items) {
      const weights = new Map<string, number>();
      for (const claim of item.claims) {
        const key = keyOfClaim(claim);
        if (!key || !byKey.has(key) || claim.weight <= 0) continue;
        weights.set(key, (weights.get(key) ?? 0) + claim.weight);
      }
      // Sin dueños, la línea se reparte entre todos, como en el motor.
      if (weights.size === 0) {
        for (const person of people) weights.set(person.key, 1);
      }
      const list = [...weights].map(([id, weight]) => ({ id, weight }));
      const allocation = allocateByWeights(item.lineTotalCents, list, payerKey);
      const allWeights = list.map((entry) => entry.weight);
      for (const { id, weight } of list) {
        const cents = allocation.get(id) ?? 0;
        const person = byKey.get(id);
        if (!person) continue;
        person.lines.push({
          label: itemLineLabel(item.name, item.quantity, weight, allWeights),
          amountCents: cents,
        });
        consumed.set(id, (consumed.get(id) ?? 0) + cents);
      }
    }
    for (const person of people) {
      person.adjustmentsCents = person.totalCents - (consumed.get(person.key) ?? 0);
    }
  }

  const amounts = people.map((person) => person.totalCents);
  const mode: ExpenseBreakdown["mode"] = hasItems
    ? "items"
    : amounts.length > 1 && amounts.every((cents) => cents === amounts[0])
      ? "equal"
      : "amounts";

  const label = hasItems ? adjustmentsLabel(input.adjustments) : null;
  const adjustmentsTotalCents = hasItems
    ? people.reduce((acc, person) => acc + person.adjustmentsCents, 0)
    : 0;

  return {
    mode,
    people,
    totalCents: input.totalCents > 0 ? input.totalCents : sumCents,
    adjustmentsLabel: label,
    adjustmentsTotalCents,
  };
}
