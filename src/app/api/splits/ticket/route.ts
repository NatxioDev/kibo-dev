import { z } from "zod";
import { isSameOriginJsonRequest } from "@/features/offline/offlineTransactionRequest";
import {
  readingLooksRight,
  reconcileTicket,
  type ReconciledTicket,
} from "@/features/splits/domain/ticketReading";
import { ticketReaders } from "@/features/splits/infrastructure/ai/ticketReaders";
import { parseCaptureQuota } from "@/features/splits/domain/captureQuota";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/sessionUser";

export const runtime = "nodejs";
export const maxDuration = 60;

/** ~3 MB de imagen en base64: la app la achica a 1600 px antes de subirla. */
const MAX_DATA_URL_LENGTH = 4_000_000;

/** Tiempo para todos los intentos, dentro del minuto de la ruta. */
const READING_BUDGET_MS = 50_000;
/** Lo más que esperamos a un solo modelo. */
const MAX_ATTEMPT_MS = 30_000;
/** Con menos que esto no vale la pena probar el siguiente. */
const MIN_ATTEMPT_MS = 5_000;

const requestSchema = z.object({
  requestId: z.string().uuid(),
  image: z
    .string()
    .max(MAX_DATA_URL_LENGTH)
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
});

/**
 * Lee la foto de un ticket (KIBO-119) dentro del límite semanal del usuario.
 * La foto no se guarda. Una lectura que falla no cuenta para el límite.
 *
 * - 200: { ticket, quota }
 * - 400: pedido inválido
 * - 401: sin sesión
 * - 422: la foto no parece un ticket (cuenta como usada)
 * - 429: { code: "quota", quota } sin fotos esta semana
 * - 502 / 503: no se pudo leer; no cuenta
 */
export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request.headers, request.url)) {
    return Response.json({ error: "Pedido no permitido." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "La foto no es válida." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Usa una foto JPG, PNG o WEBP." }, { status: 400 });
  }

  const supabase = await createClient();
  const user = await getSessionUser(supabase);
  if (!user) return Response.json({ error: "Tu sesión expiró." }, { status: 401 });

  const readers = ticketReaders(request.headers);
  if (readers.length === 0) {
    return Response.json(
      { error: "La lectura de fotos no está disponible ahora. Carga el ticket a mano." },
      { status: 503 },
    );
  }

  const reserved = await supabase.rpc("reserve_capture", { p_request_id: parsed.data.requestId });
  if (reserved.error) {
    if (reserved.error.message === "capture_quota_exceeded") {
      let quota = null;
      try {
        quota = parseCaptureQuota(JSON.parse(reserved.error.details ?? "null"));
      } catch {
        quota = null;
      }
      return Response.json({ code: "quota", quota }, { status: 429 });
    }
    return Response.json({ error: reserved.error.message }, { status: 400 });
  }
  const usageId = (reserved.data as { usage_id?: string } | null)?.usage_id;

  const finish = async (succeeded: boolean) => {
    if (!usageId) return;
    try {
      await createAdminClient().rpc("finish_capture", {
        p_usage_id: usageId,
        p_succeeded: succeeded,
      });
    } catch {
      // Si no se pudo cerrar, la reserva cuenta: mejor eso que regalar lecturas.
    }
  };

  let ticket: ReconciledTicket | null = null;
  let notReceipt = false;
  const deadline = Date.now() + READING_BUDGET_MS;
  for (const reader of readers) {
    const timeoutMs = Math.min(MAX_ATTEMPT_MS, deadline - Date.now());
    if (timeoutMs < MIN_ATTEMPT_MS) break;
    const read = await reader.read(parsed.data.image, { timeoutMs });
    if (!read.ok) continue;
    if (!read.reading.is_receipt) {
      notReceipt = true;
      break;
    }
    const candidate = reconcileTicket(read.reading);
    if (!ticket || readingLooksRight(candidate)) ticket = candidate;
    if (readingLooksRight(candidate)) break;
  }

  if (notReceipt) {
    await finish(true);
    return Response.json(
      { error: "La foto no parece un ticket. Prueba con otra o cárgalo a mano." },
      { status: 422 },
    );
  }

  if (!ticket || ticket.lines.length === 0) {
    await finish(false);
    return Response.json(
      { error: "No pudimos leer el ticket. Esta foto no cuenta para tu límite." },
      { status: 502 },
    );
  }

  await finish(true);
  const quota = await supabase.rpc("get_capture_quota");
  return Response.json({
    ticket,
    quota: quota.error ? null : parseCaptureQuota(quota.data),
  });
}
