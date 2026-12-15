import { z } from "zod";
import { transactionFormSchema } from "@/features/transactions/schemas/transactionSchema";

/** Lo que manda la cola offline (`outbox.ts`) a `/api/transactions/offline`. */
export const offlineTransactionRequestSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  values: transactionFormSchema,
});

export type OfflineTransactionRequest = z.infer<typeof offlineTransactionRequestSchema>;

/**
 * Solo pedidos de la propia app: un formulario de otro sitio no puede mandar
 * JSON sin preflight, y si trae Origin tiene que ser el nuestro.
 */
export function isSameOriginJsonRequest(headers: Headers, requestUrl: string): boolean {
  const contentType = headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) return false;

  const origin = headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(requestUrl).host;
  } catch {
    return false;
  }
}
