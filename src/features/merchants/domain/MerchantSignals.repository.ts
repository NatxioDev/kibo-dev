import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { TransactionType } from "@/features/transactions/domain/models";
import type { MerchantSignal } from "@/features/merchants/domain/models";

export interface MerchantSignalsRepository {
  listSignals(type: TransactionType): Promise<ServiceResult<MerchantSignal[]>>;
}
