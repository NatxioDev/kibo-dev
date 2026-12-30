import type { FriendProfile } from "@/features/friends/domain/models/Friendship";

/**
 * Invitados sin cuenta (KIBO-182). En el formulario viven junto a los amigos,
 * con un id propio que empieza con "guest:", para que el reparto (iguales,
 * porcentaje o montos) los trate igual que a cualquier persona.
 */
export const GUEST_ID_PREFIX = "guest:";
export const GUEST_NAME_MAX = 40;
export const GUEST_ID_PATTERN = /^guest:[A-Za-z0-9-]{1,40}$/;

export type DraftGuest = {
  id: string;
  name: string;
  /**
   * Solo niños a cargo: quién paga por él ("me", el id de un amigo o
   * "guest:..." de un invitado). Su parte se suma a la de ese adulto.
   */
  responsibleId?: string;
};

export type GuestStatus =
  | "pending"
  | "reported_paid"
  | "paid"
  | "claimed"
  | "voided";

/** Un invitado de un gasto, visto por quien pagó. */
export type ExpenseGuest = {
  id: string;
  name: string;
  amount: number;
  currency: "BOB" | "USD";
  status: GuestStatus;
  showPaymentQr: boolean;
  linkExpiresAt: string;
  reportedPaidAt: string | null;
  paidAt: string | null;
  /** Cuenta de Kibo con la que el invitado reclamó su parte, si lo hizo. */
  claimedBy: string | null;
};

/** Lo que ve el invitado en su link, sin sesión. */
export type GuestView = {
  guestName: string;
  amount: number;
  currency: "BOB" | "USD";
  status: GuestStatus | "expired";
  payerName: string;
  merchant: string | null;
  date: string;
  showPaymentQr: boolean;
  /** Niños a cargo del invitado: su parte ya está en `amount`. */
  dependents: { name: string; amount: number }[];
};

export function isGuestId(id: string): boolean {
  return id.startsWith(GUEST_ID_PREFIX);
}

export function guestIdFor(key: string): string {
  return `${GUEST_ID_PREFIX}${key}`;
}

/** "  sofi   rojas " → "sofi rojas", cortado a 40 caracteres. */
export function normalizeGuestName(name: string): string {
  return name
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, GUEST_NAME_MAX)
    .trim();
}

/**
 * Nombres pegados de una lista: uno por línea o separados por coma o punto y
 * coma. Quita viñetas y números ("1. Sofi", "- Mati") y repetidos, sin
 * distinguir mayúsculas.
 */
export function parseGuestNames(text: string, taken: string[] = []): string[] {
  const seen = new Set(taken.map((name) => name.toLowerCase()));
  const names: string[] = [];
  for (const raw of text.split(/[\n,;]+/)) {
    const name = normalizeGuestName(raw.replace(/^\s*(?:[-*•·]+|\d+[.)-]?)\s*/, ""));
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

/** Para mostrar un invitado donde la UI espera un perfil (chips, filas). */
export function guestProfile(guest: DraftGuest): FriendProfile {
  return { id: guest.id, username: null, display_name: guest.name, avatar_url: null };
}

export function guestStatusLabel(status: GuestView["status"]): string {
  switch (status) {
    case "pending":
      return "Por cobrar";
    case "reported_paid":
      return "Dice que pagó";
    case "paid":
      return "Pagado";
    case "claimed":
      return "En Kibo";
    case "voided":
      return "Anulado";
    case "expired":
      return "Link vencido";
  }
}

/** Mensaje para mandar con el link, en el tono de la app. */
export function guestShareMessage(input: {
  guestName: string;
  amountLabel: string;
  merchant: string | null;
  url: string;
}): string {
  const what = input.merchant?.trim() ? ` de ${input.merchant.trim()}` : "";
  return `Hola ${input.guestName}, tu parte${what} es ${input.amountLabel}. Aquí la ves y me avisas cuando pagues: ${input.url}`;
}
