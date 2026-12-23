import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { TransactionType } from "@/features/transactions/domain/models";
import type { MerchantSignalsRepository } from "@/features/merchants/domain/MerchantSignals.repository";
import type { MerchantSignal } from "@/features/merchants/domain/models";

type MerchantSignalRow = {
  key: string;
  display_name: string;
  uses: number;
  last_used_at: string;
  active_months: number;
  uses_90d: number;
  total_expenses: number;
};

export function toMerchantSignal(row: MerchantSignalRow): MerchantSignal {
  return {
    key: row.key,
    displayName: row.display_name,
    uses: Number(row.uses) || 0,
    lastUsedAt: row.last_used_at,
    activeMonths: Number(row.active_months) || 0,
    uses90d: Number(row.uses_90d) || 0,
    totalExpenses: Number(row.total_expenses) || 0,
  };
}

export class SupabaseMerchantSignalsRepository implements MerchantSignalsRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listSignals(type: TransactionType): Promise<ServiceResult<MerchantSignal[]>> {
    const { data, error } = await this.supabase.rpc("list_merchant_signals", {
      p_type: type,
      p_limit: 50,
    });

    if (error) {
      return { success: false, error: "No se pudieron cargar tus comercios." };
    }

    return {
      success: true,
      data: ((data ?? []) as MerchantSignalRow[]).map(toMerchantSignal),
    };
  }
}
