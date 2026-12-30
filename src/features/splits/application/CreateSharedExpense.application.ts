import type { SplitRepository } from "@/features/splits/domain/Split.repository";
import type { DraftGuest } from "@/features/splits/domain/guests";
import type { ItemizedSharePayload } from "@/features/splits/domain/itemizedPayload";
import type { ResolvedSplit, ServiceResult, SplitWriteResult } from "@/features/splits/domain/models";

export class CreateSharedExpense {
  constructor(private readonly splitRepository: SplitRepository) {}

  execute(split: ResolvedSplit): Promise<ServiceResult<SplitWriteResult>> {
    return this.splitRepository.createExpense(split);
  }

  executeItemized(
    split: ResolvedSplit,
    detail: Pick<ItemizedSharePayload, "items" | "adjustments" | "dependents"> & {
      guests?: DraftGuest[];
    },
  ): Promise<ServiceResult<SplitWriteResult>> {
    return this.splitRepository.createItemizedExpense(split, detail);
  }
}
