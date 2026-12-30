import { z } from "zod";
import { CURRENCY_CODES } from "@/core/domain/value-objects";
import { GUEST_ID_PATTERN, GUEST_NAME_MAX } from "@/features/splits/domain/guests";

const amount = z.number().nonnegative("El monto no puede ser negativo.");

/** Un amigo (uuid) o un invitado sin cuenta ("guest:..."). */
const splitPersonId = z.union([z.string().uuid(), z.string().regex(GUEST_ID_PATTERN)]);

/** Niños a cargo: quién paga por él ("me", un amigo o un invitado). */
const responsibleId = z.union([
  z.literal("me"),
  z.string().uuid(),
  z.string().regex(GUEST_ID_PATTERN),
]);

export const splitDraftSchema = z.object({
  payerConsumes: z.boolean(),
  mode: z.enum(["equal", "custom"]),
  friendIds: z.array(splitPersonId).min(1, "Elige al menos una persona.").max(30),
  payerAmount: amount,
  friendAmounts: z.array(
    z.object({
      userId: splitPersonId,
      amount,
    }),
  ),
  guests: z
    .array(
      z.object({
        id: z.string().regex(GUEST_ID_PATTERN),
        name: z
          .string()
          .trim()
          .min(1, "Cada invitado necesita un nombre.")
          .max(GUEST_NAME_MAX, `El nombre de un invitado admite hasta ${GUEST_NAME_MAX} caracteres.`),
        responsibleId: responsibleId.optional(),
      }),
    )
    .max(30)
    .optional(),
});

export const settlementAmountSchema = z.object({
  userId: z.string().uuid(),
  amount: z.number().positive("El monto del pago tiene que ser mayor que 0."),
  currency: z.enum(CURRENCY_CODES),
});

export const shareIdSchema = z.object({
  shareId: z.string().uuid(),
  categoryId: z.string().uuid().optional(),
});

/** "me" es quien pagó; el servidor lo cambia por su id. "guest:..." es un invitado sin cuenta. */
const personId = z.union([z.literal("me"), z.string().uuid(), z.string().regex(GUEST_ID_PATTERN)]);
const cents = z.number().int().nonnegative();

export const itemizedDraftSchema = z.object({
  payerId: z.literal("me"),
  participantIds: z.array(personId).min(2, "Elige al menos una persona.").max(30),
  lines: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: z.string().trim().min(1, "Cada producto necesita un nombre.").max(80),
        quantity: z.number().positive().max(9999),
        unitPriceCents: cents,
        totalCents: cents.positive("Cada producto tiene que tener un precio mayor a 0."),
        source: z.enum(["manual", "photo"]),
        claims: z
          .array(z.object({ participantId: personId, weight: z.number().int().positive().max(9999) }))
          .max(30),
      }),
    )
    .min(1, "Agrega al menos un producto.")
    .max(100, "Un ticket admite hasta 100 productos."),
  adjustments: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        kind: z.enum(["tip", "service", "cover", "discount", "tax", "other"]),
        mode: z.enum(["percent", "fixed"]),
        value: cents,
        split: z.enum(["proportional", "equal", "per_person"]),
        appliesTo: z.array(personId).max(30).optional(),
      }),
    )
    .max(10),
  guests: z
    .array(
      z.object({
        id: z.string().regex(GUEST_ID_PATTERN),
        name: z.string().trim().min(1, "Cada invitado necesita un nombre.").max(GUEST_NAME_MAX),
        responsibleId: responsibleId.optional(),
      }),
    )
    .max(30)
    .optional(),
  claimSessionId: z.string().uuid().optional(),
});
