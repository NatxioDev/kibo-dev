/** Una transacción solo puede apuntar a una cuenta del propio usuario. */
export function ownsAccount(
  accountId: string,
  ownedAccountIds: readonly string[],
): boolean {
  return ownedAccountIds.includes(accountId);
}
