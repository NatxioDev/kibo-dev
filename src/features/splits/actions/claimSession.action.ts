"use server";

import { z } from "zod";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type {
  ClaimSessionView,
  PayerClaimSession,
} from "@/features/splits/domain/claimSession";
import { GUEST_ID_PATTERN } from "@/features/splits/domain/guests";
import { SupabaseClaimSessionRepository } from "@/features/splits/infrastructure/supabase/SupabaseClaimSession.repository";
import { createClient } from "@/lib/supabase/server";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const uuid = z.string().uuid();

const openSchema = z.object({
  currency: z.enum(["BOB", "USD"]),
  merchant: z.string().trim().max(80).nullable(),
  people: z
    .array(
      z.object({
        key: z.union([uuid, z.string().regex(GUEST_ID_PATTERN)]),
        name: z.string().trim().min(1).max(40),
      }),
    )
    .min(1)
    .max(29),
  items: z
    .array(
      z.object({
        key: z.string().min(1).max(64),
        name: z.string().trim().min(1).max(80),
        quantity: z.number().positive().max(9999),
        unitPrice: z.number().nonnegative(),
        lineTotal: z.number().positive(),
      }),
    )
    .min(1)
    .max(100),
});

const marksSchema = z
  .array(z.object({ itemId: uuid, weight: z.number().int().min(1).max(9999) }))
  .max(100);

async function repository() {
  return new SupabaseClaimSessionRepository(await createClient());
}

export async function openClaimSessionAction(
  input: z.input<typeof openSchema>,
): Promise<ServiceResult<{ id: string; token: string }>> {
  const parsed = openSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Revisa los productos y las personas antes de compartir." };
  }
  return (await repository()).open(parsed.data);
}

export async function getPayerClaimSessionAction(
  sessionId: string,
): Promise<ServiceResult<PayerClaimSession>> {
  if (!uuid.safeParse(sessionId).success) {
    return { success: false, error: "No encontramos ese link." };
  }
  return (await repository()).forPayer(sessionId);
}

export async function closeClaimSessionAction(sessionId: string): Promise<ServiceResult<null>> {
  if (!uuid.safeParse(sessionId).success) return { success: true, data: null };
  return (await repository()).close(sessionId);
}

/** Quien abre el link marca lo suyo, sin sesión. */
export async function setClaimMarksAction(
  token: string,
  personId: string,
  marks: { itemId: string; weight: number }[],
): Promise<ServiceResult<ClaimSessionView | null>> {
  const parsedMarks = marksSchema.safeParse(marks);
  if (
    !tokenSchema.safeParse(token).success ||
    !uuid.safeParse(personId).success ||
    !parsedMarks.success
  ) {
    return { success: false, error: "Lo que marcaste no es válido." };
  }
  const repo = await repository();
  const saved = await repo.setMarks(token, personId, parsedMarks.data);
  if (!saved.success) return saved;
  return repo.view(token);
}

/** Para refrescar la vista del link sin recargar la página. */
export async function getClaimSessionAction(
  token: string,
): Promise<ServiceResult<ClaimSessionView | null>> {
  if (!tokenSchema.safeParse(token).success) return { success: true, data: null };
  return (await repository()).view(token);
}
