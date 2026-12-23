"use server";

import { z } from "zod";
import { createServerDependenciesWithFriendship } from "@/core/infrastructure/factories/createServerDependenciesWithFriendship";
import { GetMerchantSuggestions } from "@/features/merchants/application/GetMerchantSuggestions.application";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { UserMerchantSuggestions } from "@/features/merchants/domain/models";
import type { TransactionType } from "@/features/transactions/domain/models";

const listMerchantSuggestionsSchema = z.object({
  type: z.enum(["EXPENSE", "INCOME"]),
});

export async function listMerchantSuggestionsAction(
  type: TransactionType,
): Promise<ServiceResult<UserMerchantSuggestions>> {
  const parsed = listMerchantSuggestionsSchema.safeParse({ type });
  if (!parsed.success) {
    return { success: false, error: "El tipo de transacción no es válido." };
  }

  const supabase = await createClient();
  const user = await getSessionUser(supabase);
  if (!user) {
    return { success: false, error: "Debes iniciar sesión." };
  }

  const { merchantSignalsRepository } = createServerDependenciesWithFriendship(supabase);
  const result = await new GetMerchantSuggestions(merchantSignalsRepository).execute(
    parsed.data.type,
  );
  if (!result.success) return result;

  return { success: true, data: { userId: user.id, ...result.data } };
}
