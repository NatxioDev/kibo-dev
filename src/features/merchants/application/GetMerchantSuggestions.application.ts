import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { TransactionType } from "@/features/transactions/domain/models";
import type { MerchantSignalsRepository } from "@/features/merchants/domain/MerchantSignals.repository";
import type { MerchantSuggestions } from "@/features/merchants/domain/models";
import { rankMerchants } from "@/features/merchants/domain/rankMerchants";

/**
 * Recomendaciones de comercios para el formulario de gastos. Hoy lee solo las
 * señales del propio usuario; más adelante se pueden sumar otras fuentes.
 */
export class GetMerchantSuggestions {
  constructor(private readonly repository: MerchantSignalsRepository) {}

  async execute(
    type: TransactionType,
    today: Date = new Date(),
  ): Promise<ServiceResult<MerchantSuggestions>> {
    const result = await this.repository.listSignals(type);
    if (!result.success) return result;
    return { success: true, data: rankMerchants(result.data, today) };
  }
}
