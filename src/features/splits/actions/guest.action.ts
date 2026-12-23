"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import { sendPush } from "@/features/notifications/push/sendPush";
import { SupabaseGuestShareRepository } from "@/features/splits/infrastructure/supabase/SupabaseGuestShare.repository";
import { createClient } from "@/lib/supabase/server";

const guestIdSchema = z.string().uuid();
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

async function repository() {
  return new SupabaseGuestShareRepository(await createClient());
}

/**
 * Quien pagó pide el link de un invitado para compartirlo. Devuelve solo el
 * token: la URL se arma en el navegador con su propio origen.
 */
export async function shareGuestLinkAction(
  guestId: string,
  showPaymentQr: boolean,
): Promise<ServiceResult<{ token: string }>> {
  if (!guestIdSchema.safeParse(guestId).success) {
    return { success: false, error: "No encontramos a ese invitado." };
  }
  const result = await (await repository()).shareLink(guestId, showPaymentQr === true);
  if (!result.success) return result;
  return { success: true, data: { token: result.data.token } };
}

export async function setGuestPaidAction(
  guestId: string,
  expenseId: string,
  paid: boolean,
): Promise<ServiceResult<null>> {
  if (!guestIdSchema.safeParse(guestId).success || !guestIdSchema.safeParse(expenseId).success) {
    return { success: false, error: "No encontramos a ese invitado." };
  }
  const result = await (await repository()).setPaid(guestId, paid === true);
  if (result.success) revalidatePath(`/friends/expenses/${expenseId}`);
  return result;
}

/** El invitado, desde su link y sin sesión, avisa que ya pagó. */
export async function reportGuestPaidAction(token: string): Promise<ServiceResult<null>> {
  if (!tokenSchema.safeParse(token).success) {
    return { success: false, error: "Este link no es válido." };
  }
  const result = await (await repository()).reportPaid(token);
  if (!result.success) return result;
  await Promise.all(result.data.notificationIds.map(sendPush));
  revalidatePath(`/i/${token}`);
  return { success: true, data: null };
}

/** El invitado, ya con cuenta, guarda su parte en Kibo. */
export async function claimGuestShareAction(
  token: string,
): Promise<ServiceResult<{ payerId: string }>> {
  if (!tokenSchema.safeParse(token).success) {
    return { success: false, error: "Este link no es válido." };
  }
  const result = await (await repository()).claim(token);
  if (!result.success) return result;
  await Promise.all(result.data.notificationIds.map(sendPush));
  revalidatePath("/");
  revalidatePath("/friends", "layout");
  return { success: true, data: { payerId: result.data.payerId } };
}
