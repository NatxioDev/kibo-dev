"use server";

import { z } from "zod";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { GetMerchantSuggestions } from "@/features/merchants/application/GetMerchantSuggestions.application";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { MerchantSuggestions } from "@/features/merchants/domain/models";
import type { TransactionType } from "@/features/transactions/domain/models";

const listMerchantSuggestionsSchema = z.object({
  type: z.enum(["EXPENSE", "INCOME"]),
});

export async function listMerchantSuggestionsAction(
  type: TransactionType,
): Promise<ServiceResult<MerchantSuggestions>> {
  const parsed = listMerchantSuggestionsSchema.safeParse({ type });
  if (!parsed.success) {
    return { success: false, error: "El tipo de transacción no es válido." };
  }

  const { merchantSignalsRepository } = await createServerDependencies();
  return new GetMerchantSuggestions(merchantSignalsRepository).execute(parsed.data.type);
}
