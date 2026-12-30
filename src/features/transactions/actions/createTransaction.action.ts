"use server";

import { revalidatePath } from "next/cache";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { sendPush } from "@/features/notifications/push/sendPush";
import { CreateSharedExpense } from "@/features/splits/application/CreateSharedExpense.application";
import { CreateTransaction } from "@/features/transactions/application/CreateTransaction.application";
import { checkTransactionAccount } from "@/features/transactions/application/checkTransactionAccount";
import type { ServiceResult } from "@/core/domain/ServiceResult";
import type { TransactionFormValues } from "@/features/transactions/domain/models";
import { resolveSplitDraft } from "@/features/splits/domain/resolveSplit";
import type { SplitDraft } from "@/features/splits/domain/models";
import { itemizedDraftSchema, splitDraftSchema } from "@/features/splits/schemas/splitSchema";
import { buildItemizedPayload, type ItemizedDraft } from "@/features/splits/domain/itemizedPayload";
import { toCents } from "@/features/splits/domain/splitAmount";
import { transactionFormSchema } from "@/features/transactions/schemas/transactionSchema";
import { SupabaseClaimSessionRepository } from "@/features/splits/infrastructure/supabase/SupabaseClaimSession.repository";
import { createClient } from "@/lib/supabase/server";

function revalidateMoneyPaths() {
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/friends", "layout");
}

export async function createTransactionAction(
  values: TransactionFormValues,
  split: SplitDraft | null = null,
  itemized: ItemizedDraft | null = null,
): Promise<ServiceResult<{ id: string | null; guestExpenseId?: string }>> {
  const parsed = transactionFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      success: false,
      error: "Los datos de la transacción no son válidos.",
    };
  }

  const { transactionRepository, splitRepository, accountRepository } =
    await createServerDependencies();

  // Nuevas transacciones deben asociarse a una cuenta activa cuando el usuario ya tiene cuentas.
  const accountError = await checkTransactionAccount(
    accountRepository,
    parsed.data.account_id,
  );
  if (accountError) return { success: false, error: accountError };

  if (itemized && parsed.data.type === "EXPENSE") {
    const draft = itemizedDraftSchema.safeParse(itemized);
    if (!draft.success) {
      return {
        success: false,
        error: draft.error.issues[0]?.message ?? "El reparto por productos no es válido.",
      };
    }

    const built = buildItemizedPayload(draft.data);
    if (!built.success) return built;
    const payload = built.data;
    if (toCents(payload.totalAmount) !== toCents(parsed.data.amount)) {
      return { success: false, error: "El monto no coincide con el total del ticket." };
    }

    const result = await new CreateSharedExpense(splitRepository).executeItemized(
      {
        totalAmount: payload.totalAmount,
        currency: parsed.data.currency,
        date: parsed.data.date,
        merchant: parsed.data.merchant,
        description: parsed.data.description,
        payerConsumes: payload.payerConsumes,
        payerAmount: payload.payerAmount,
        categoryId: parsed.data.category_id,
        paymentMethodId: parsed.data.payment_method_id,
        participants: payload.participants.map((item) => ({
          userId: item.user_id,
          amount: item.amount,
        })),
      },
      {
        items: payload.items,
        adjustments: payload.adjustments,
        dependents: payload.dependents,
        guests: draft.data.guests ?? [],
      },
    );
    if (!result.success) return result;

    // KIBO-183: el link para marcar se cierra al guardar el gasto.
    if (draft.data.claimSessionId) {
      await new SupabaseClaimSessionRepository(await createClient()).close(
        draft.data.claimSessionId,
      );
    }

    revalidateMoneyPaths();
    await Promise.all(result.data.notificationIds.map(sendPush));
    return {
      success: true,
      data: {
        id: result.data.transactionId,
        ...(result.data.guestCount ? { guestExpenseId: result.data.expenseId } : {}),
      },
    };
  }

  if (split && parsed.data.type === "EXPENSE") {
    const draft = splitDraftSchema.safeParse(split);
    if (!draft.success) {
      return {
        success: false,
        error: draft.error.issues[0]?.message ?? "El reparto no es válido.",
      };
    }

    const resolved = resolveSplitDraft({
      totalAmount: parsed.data.amount,
      currency: parsed.data.currency,
      date: parsed.data.date,
      merchant: parsed.data.merchant,
      description: parsed.data.description,
      categoryId: parsed.data.category_id,
      paymentMethodId: parsed.data.payment_method_id,
      draft: draft.data,
    });
    if (!resolved.ok) return { success: false, error: resolved.error };

    const result = await new CreateSharedExpense(splitRepository).execute(resolved.split);
    if (!result.success) return result;

    revalidateMoneyPaths();
    await Promise.all(result.data.notificationIds.map(sendPush));
    return {
      success: true,
      data: {
        id: result.data.transactionId,
        // Con invitados, quien pagó sigue al gasto para mandarles su link.
        ...(result.data.guestCount ? { guestExpenseId: result.data.expenseId } : {}),
      },
    };
  }

  const result = await new CreateTransaction(transactionRepository).execute(parsed.data);
  if (!result.success) return result;

  revalidateMoneyPaths();
  return { success: true, data: { id: result.data.id } };
}
