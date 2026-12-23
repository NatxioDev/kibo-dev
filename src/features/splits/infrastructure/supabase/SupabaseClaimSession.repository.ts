import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type {
  ClaimSessionView,
  PayerClaimSession,
} from "@/features/splits/domain/claimSession";
import { mapSplitError } from "@/features/splits/infrastructure/supabase/mapSplitError";
import { GUEST_TOKEN_PATTERN } from "@/features/splits/infrastructure/supabase/SupabaseGuestShare.repository";

type StateRow = {
  merchant: string | null;
  currency: "BOB" | "USD";
  status: ClaimSessionView["status"];
  items: {
    id: string;
    key: string;
    name: string;
    quantity: number | string;
    unit_price: number | string;
    line_total: number | string;
    marks: { person_id: string; weight: number }[];
  }[];
  people: { id: string; name: string; is_payer: boolean; marked: boolean }[];
  token?: string;
  person_keys?: Record<string, string>;
};

function fail<T>(error: { message: string; code?: string }): ServiceResult<T> {
  return { success: false, error: mapSplitError(error) };
}

function toView(row: StateRow): ClaimSessionView {
  return {
    merchant: row.merchant,
    currency: row.currency,
    status: row.status,
    items: (row.items ?? []).map((item) => ({
      id: item.id,
      key: item.key,
      name: item.name,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      lineTotal: Number(item.line_total),
      marks: (item.marks ?? []).map((mark) => ({ personId: mark.person_id, weight: mark.weight })),
    })),
    people: (row.people ?? []).map((person) => ({
      id: person.id,
      name: person.name,
      isPayer: person.is_payer,
      marked: person.marked,
    })),
  };
}

/** Sesiones para marcar productos por link (KIBO-183). */
export class SupabaseClaimSessionRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async open(input: {
    currency: "BOB" | "USD";
    merchant: string | null;
    people: { key: string; name: string }[];
    items: { key: string; name: string; quantity: number; unitPrice: number; lineTotal: number }[];
  }): Promise<ServiceResult<{ id: string; token: string }>> {
    const { data, error } = await this.supabase.rpc("open_split_claim_session", {
      p_currency: input.currency,
      p_merchant: input.merchant,
      p_people: input.people,
      p_items: input.items.map((item) => ({
        key: item.key,
        name: item.name,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        line_total: item.lineTotal,
      })),
    });
    if (error) return fail(error);
    const payload = data as { id: string; token: string };
    return { success: true, data: { id: payload.id, token: payload.token } };
  }

  async view(token: string): Promise<ServiceResult<ClaimSessionView | null>> {
    if (!GUEST_TOKEN_PATTERN.test(token)) return { success: true, data: null };
    const { data, error } = await this.supabase.rpc("get_split_claim_session", { p_token: token });
    if (error) return fail(error);
    return { success: true, data: data ? toView(data as StateRow) : null };
  }

  async setMarks(
    token: string,
    personId: string,
    marks: { itemId: string; weight: number }[],
  ): Promise<ServiceResult<null>> {
    const { error } = await this.supabase.rpc("set_split_claim_marks", {
      p_token: token,
      p_person_id: personId,
      p_marks: marks.map((mark) => ({ item_id: mark.itemId, weight: mark.weight })),
    });
    if (error) return fail(error);
    return { success: true, data: null };
  }

  async forPayer(sessionId: string): Promise<ServiceResult<PayerClaimSession>> {
    const { data, error } = await this.supabase.rpc("get_split_claim_session_for_payer", {
      p_session_id: sessionId,
    });
    if (error) return fail(error);
    const row = data as StateRow;
    return {
      success: true,
      data: { ...toView(row), token: row.token ?? "", personKeys: row.person_keys ?? {} },
    };
  }

  async close(sessionId: string): Promise<ServiceResult<null>> {
    const { error } = await this.supabase.rpc("close_split_claim_session", {
      p_session_id: sessionId,
    });
    if (error) return fail(error);
    return { success: true, data: null };
  }
}
