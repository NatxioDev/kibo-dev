import type { ClaimMap } from "./ticketDraft";

/**
 * Link para que cada uno marque lo suyo en un ticket (KIBO-183). Es un
 * borrador compartido: no crea deudas. Quien pagó trae las marcas al editor y
 * guarda el gasto como siempre.
 */
export type ClaimSessionItem = {
  id: string;
  /** Id de la línea en el editor de quien pagó. */
  key: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  marks: { personId: string; weight: number }[];
};

export type ClaimSessionPerson = {
  id: string;
  name: string;
  isPayer: boolean;
  marked: boolean;
};

export type ClaimSessionStatus = "open" | "closed" | "expired";

export type ClaimSessionView = {
  merchant: string | null;
  currency: "BOB" | "USD";
  status: ClaimSessionStatus;
  items: ClaimSessionItem[];
  people: ClaimSessionPerson[];
};

export type PayerClaimSession = ClaimSessionView & {
  token: string;
  /** Id de persona en la sesión → id en el editor ("me", amigo o "guest:..."). */
  personKeys: Record<string, string>;
};

/**
 * Pasa las marcas al mapa del editor. Solo cambia las líneas que alguien
 * marcó; las demás quedan como estaban.
 */
export function marksToClaims(session: PayerClaimSession, current: ClaimMap): ClaimMap {
  const next: ClaimMap = { ...current };
  for (const item of session.items) {
    if (item.marks.length === 0) continue;
    const owners: Record<string, number> = {};
    for (const mark of item.marks) {
      const participant = session.personKeys[mark.personId];
      if (participant) owners[participant] = (owners[participant] ?? 0) + mark.weight;
    }
    next[item.key] = owners;
  }
  return next;
}

/** Unidades que ya marcaron otras personas en un producto. */
export function unitsMarkedByOthers(item: ClaimSessionItem, personId: string): number {
  return item.marks
    .filter((mark) => mark.personId !== personId)
    .reduce((sum, mark) => sum + mark.weight, 0);
}

export function markedCount(view: ClaimSessionView): { marked: number; total: number } {
  const others = view.people.filter((person) => !person.isPayer);
  return { marked: others.filter((person) => person.marked).length, total: others.length };
}

/**
 * Cuánto pone una persona por un producto de varias unidades. Si entre todos
 * marcaron más unidades de las que hay (2 jarras, 3 marcas), se comparte en
 * proporción a lo marcado.
 */
export function unitsShareCents(
  item: Pick<ClaimSessionItem, "quantity" | "unitPrice" | "lineTotal">,
  units: number,
  othersUnits: number,
): number {
  if (units <= 0) return 0;
  const marked = units + othersUnits;
  if (marked <= item.quantity) return Math.round(item.unitPrice * 100) * units;
  return Math.round((Math.round(item.lineTotal * 100) * units) / marked);
}
