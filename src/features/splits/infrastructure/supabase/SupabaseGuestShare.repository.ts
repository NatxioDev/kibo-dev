import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type {
  ExpenseGuest,
  GuestStatus,
  GuestView,
} from "@/features/splits/domain/guests";
import { mapSplitError } from "@/features/splits/infrastructure/supabase/mapSplitError";

/** Tokens de link: 32 bytes en base64url. Cualquier otra cosa ni llega a la base. */
export const GUEST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

type GuestRow = {
  id: string;
  name: string;
  amount: number | string;
  currency: "BOB" | "USD";
  status: GuestStatus;
  show_payment_qr: boolean;
  link_expires_at: string;
  reported_paid_at: string | null;
  paid_at: string | null;
  claimed_by?: string | null;
};

type GuestViewRow = {
  guest_name: string;
  amount: number | string;
  currency: "BOB" | "USD";
  status: GuestView["status"];
  payer_name: string;
  merchant: string | null;
  date: string;
  show_payment_qr: boolean;
  dependents?: { name: string; amount: number | string }[] | null;
};

function fail<T>(error: { message: string; code?: string }): ServiceResult<T> {
  return { success: false, error: mapSplitError(error) };
}

function notificationIds(data: unknown): string[] {
  const ids = (data as { notification_ids?: unknown } | null)?.notification_ids;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
}

/**
 * Invitados sin cuenta (KIBO-182). Todo pasa por funciones de la base: la tabla
 * no se lee desde el cliente y el token solo vuelve a quien pagó.
 */
export class SupabaseGuestShareRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listForExpense(expenseId: string): Promise<ServiceResult<ExpenseGuest[]>> {
    const { data, error } = await this.supabase.rpc("list_shared_expense_guests", {
      p_expense_id: expenseId,
    });
    if (error) return fail(error);
    const rows = (Array.isArray(data) ? data : []) as GuestRow[];
    return {
      success: true,
      data: rows.map((row) => ({
        id: row.id,
        name: row.name,
        amount: Number(row.amount),
        currency: row.currency,
        status: row.status,
        showPaymentQr: row.show_payment_qr,
        linkExpiresAt: row.link_expires_at,
        reportedPaidAt: row.reported_paid_at,
        paidAt: row.paid_at,
        claimedBy: row.claimed_by ?? null,
      })),
    };
  }

  /** Token del link (lo renueva si venció) y la opción de mostrar el QR. */
  async shareLink(
    guestId: string,
    showPaymentQr: boolean,
  ): Promise<ServiceResult<{ token: string; expiresAt: string }>> {
    const { data, error } = await this.supabase.rpc("share_guest_link", {
      p_guest_id: guestId,
      p_show_payment_qr: showPaymentQr,
    });
    if (error) return fail(error);
    const payload = data as { token: string; expires_at: string };
    if (!GUEST_TOKEN_PATTERN.test(payload?.token ?? "")) {
      return { success: false, error: "No pudimos crear el link. Inténtalo de nuevo." };
    }
    return { success: true, data: { token: payload.token, expiresAt: payload.expires_at } };
  }

  async setPaid(guestId: string, paid: boolean): Promise<ServiceResult<null>> {
    const { error } = await this.supabase.rpc("set_guest_paid", {
      p_guest_id: guestId,
      p_paid: paid,
    });
    if (error) return fail(error);
    return { success: true, data: null };
  }

  async view(token: string): Promise<ServiceResult<GuestView | null>> {
    if (!GUEST_TOKEN_PATTERN.test(token)) return { success: true, data: null };
    const { data, error } = await this.supabase.rpc("get_guest_view", { p_token: token });
    if (error) return fail(error);
    if (!data) return { success: true, data: null };
    const row = data as GuestViewRow;
    return {
      success: true,
      data: {
        guestName: row.guest_name,
        amount: Number(row.amount),
        currency: row.currency,
        status: row.status,
        payerName: row.payer_name,
        merchant: row.merchant,
        date: row.date,
        showPaymentQr: row.show_payment_qr,
        dependents: (row.dependents ?? []).map((dependent) => ({
          name: dependent.name,
          amount: Number(dependent.amount),
        })),
      },
    };
  }

  async reportPaid(token: string): Promise<ServiceResult<{ notificationIds: string[] }>> {
    if (!GUEST_TOKEN_PATTERN.test(token)) {
      return { success: false, error: "Este link no es válido." };
    }
    const { data, error } = await this.supabase.rpc("report_guest_paid", { p_token: token });
    if (error) return fail(error);
    return { success: true, data: { notificationIds: notificationIds(data) } };
  }

  async claim(
    token: string,
  ): Promise<ServiceResult<{ expenseId: string; payerId: string; notificationIds: string[] }>> {
    if (!GUEST_TOKEN_PATTERN.test(token)) {
      return { success: false, error: "Este link no es válido." };
    }
    const { data, error } = await this.supabase.rpc("claim_guest_share", { p_token: token });
    if (error) return fail(error);
    const payload = data as { expense_id: string; payer_id: string };
    return {
      success: true,
      data: {
        expenseId: payload.expense_id,
        payerId: payload.payer_id,
        notificationIds: notificationIds(data),
      },
    };
  }
}
