import { revalidatePath } from "next/cache";
import { createServerDependenciesWithFriendship } from "@/core/infrastructure/factories/createServerDependenciesWithFriendship";
import {
  isSameOriginJsonRequest,
  offlineTransactionRequestSchema,
} from "@/features/offline/offlineTransactionRequest";
import { CreateTransaction } from "@/features/transactions/application/CreateTransaction.application";
import { checkTransactionAccount } from "@/features/transactions/application/checkTransactionAccount";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * Sube un movimiento registrado sin conexión. Es una ruta estable y no una
 * server action porque la cola puede subirse después de un deploy.
 *
 * Respuestas que entiende la cola (`outbox.ts`):
 * - 200: guardado (o ya estaba guardado con ese id).
 * - 401: sin sesión; queda en espera.
 * - 409: es de otra cuenta; queda en espera.
 * - 400 / 422: no se puede guardar así; el usuario decide.
 * - 5xx: reintentar más tarde.
 */
export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request.headers, request.url)) {
    return Response.json({ error: "Pedido no permitido." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Los datos del movimiento no son válidos." }, { status: 400 });
  }

  const parsed = offlineTransactionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Los datos del movimiento no son válidos." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return Response.json({ error: "Tu sesión expiró." }, { status: 401 });
  }

  if (parsed.data.userId !== user.id) {
    return Response.json({ error: "Este movimiento es de otra cuenta." }, { status: 409 });
  }

  const { transactionRepository, accountRepository } =
    createServerDependenciesWithFriendship(supabase);

  const accountError = await checkTransactionAccount(
    accountRepository,
    parsed.data.values.account_id,
  );
  if (accountError) {
    return Response.json({ error: accountError }, { status: 422 });
  }

  const result = await new CreateTransaction(transactionRepository).execute(
    parsed.data.values,
    { id: parsed.data.id },
  );
  if (!result.success) {
    return Response.json({ error: result.error }, { status: 500 });
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/friends", "layout");

  return Response.json({ id: result.data.id });
}
