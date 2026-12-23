import "server-only";

import { PAYMENT_QR_BUCKET, PAYMENT_QR_SIGNED_URL_SECONDS } from "@/features/payment-qr/domain/constants";
import { paymentQrValidityMessage } from "@/features/payment-qr/domain/copy";
import { formatQrDay } from "@/features/payment-qr/domain/format";
import { paymentQrValidity, todayInBolivia } from "@/features/payment-qr/domain/validity";
import { createAdminClient } from "@/lib/supabase/admin";

export type GuestPaymentQr = {
  signedUrl: string;
  label: string | null;
  validityNote: string;
};

/**
 * QR de cobro de quien pagó, para el link de un invitado sin sesión. Solo si
 * quien pagó eligió mostrarlo en ese link y el link sigue por cobrar: la base
 * lo decide (guest_payment_qr_owner). El archivo se firma por poco tiempo.
 */
export async function loadGuestPaymentQr(token: string): Promise<GuestPaymentQr | null> {
  try {
    const admin = createAdminClient();
    const { data: ownerId, error } = await admin.rpc("guest_payment_qr_owner", {
      p_token: token,
    });
    if (error || typeof ownerId !== "string") return null;

    const [{ data: row }, { data: profile }] = await Promise.all([
      admin
        .from("payment_qrs")
        .select("object_path, label, manual_expires_on")
        .eq("user_id", ownerId)
        .maybeSingle(),
      admin.from("profiles").select("display_name, username").eq("id", ownerId).maybeSingle(),
    ]);
    if (!row?.object_path) return null;

    const signed = await admin.storage
      .from(PAYMENT_QR_BUCKET)
      .createSignedUrl(row.object_path as string, PAYMENT_QR_SIGNED_URL_SECONDS);
    if (signed.error || !signed.data?.signedUrl) return null;

    const ownerName =
      (profile?.display_name as string | null)?.trim() ||
      (profile?.username ? `@${profile.username as string}` : "quien pagó");
    const expiresOn = (row.manual_expires_on as string | null) ?? null;
    return {
      signedUrl: signed.data.signedUrl,
      label: (row.label as string | null) ?? null,
      validityNote: paymentQrValidityMessage(
        paymentQrValidity(expiresOn, todayInBolivia(new Date())),
        expiresOn ? formatQrDay(expiresOn) : null,
        ownerName,
        false,
      ),
    };
  } catch {
    return null;
  }
}
