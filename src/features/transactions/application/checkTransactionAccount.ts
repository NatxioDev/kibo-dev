import type { AccountRepository } from "@/features/accounts/domain/Account.repository";

/**
 * Una transacción nueva tiene que ir a una cuenta activa del usuario cuando ya
 * tiene cuentas. Devuelve el error para mostrar, o `null` si está bien.
 */
export async function checkTransactionAccount(
  accountRepository: AccountRepository,
  accountId: string | null,
): Promise<string | null> {
  const activeAccounts = await accountRepository.listActive();
  if (!activeAccounts.success || activeAccounts.data.length === 0) return null;

  if (!accountId) return "Selecciona una cuenta.";

  const owned = activeAccounts.data.some((account) => account.id === accountId);
  return owned ? null : "La cuenta seleccionada no está disponible.";
}
