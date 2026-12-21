import "server-only";
import {
  TICKET_READING_PROMPT,
  ticketReadingJsonSchema,
  ticketReadingSchema,
  type TicketReading,
} from "@/features/splits/domain/ticketReading";

const GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";
export const DEFAULT_TICKET_MODEL = "anthropic/claude-haiku-5.5";
export const DEFAULT_TICKET_RETRY_MODEL = "google/gemini-3.8-flash";

export type TicketReadError = "not_configured" | "model_failed" | "invalid_output";

/**
 * Token para AI Gateway: en Vercel llega el OIDC del deployment en el header
 * `x-vercel-oidc-token`; en local sirve AI_GATEWAY_API_KEY o VERCEL_OIDC_TOKEN.
 */
export function gatewayToken(headers: Headers): string | null {
  const source = process.env.AI_GATEWAY_API_KEY
    ? "api_key"
    : headers.get("x-vercel-oidc-token")
      ? "oidc_header"
      : process.env.VERCEL_OIDC_TOKEN
        ? "oidc_env"
        : "none";
  console.info("[ticket-reader] token de AI Gateway:", source);
  return (
    process.env.AI_GATEWAY_API_KEY ||
    headers.get("x-vercel-oidc-token") ||
    process.env.VERCEL_OIDC_TOKEN ||
    null
  );
}

function stripFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

/** Lee el ticket con un modelo con visión y salida estructurada. La foto no se guarda. */
export async function readTicketImage(
  imageDataUrl: string,
  model: string,
  token: string,
): Promise<{ ok: true; reading: TicketReading } | { ok: false; error: TicketReadError }> {
  let response: Response;
  try {
    response = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 4000,
        messages: [
          { role: "system", content: TICKET_READING_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: "Lee este ticket." },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "ticket", strict: true, schema: ticketReadingJsonSchema },
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    console.error("[ticket-reader] fetch falló", model, error instanceof Error ? error.name : "unknown");
    return { ok: false, error: "model_failed" };
  }

  if (!response.ok) {
    // Solo el estado y el mensaje de AI Gateway: nunca la foto ni el token.
    const detail = await response.text().catch(() => "");
    console.error("[ticket-reader] AI Gateway respondió", model, response.status, detail.slice(0, 500));
    return { ok: false, error: "model_failed" };
  }

  let content: unknown;
  try {
    const json = (await response.json()) as {
      choices?: { message?: { content?: string | null } }[];
    };
    const text = json.choices?.[0]?.message?.content;
    if (!text) {
      console.error("[ticket-reader] respuesta sin texto", model);
      return { ok: false, error: "invalid_output" };
    }
    content = JSON.parse(stripFences(text));
  } catch {
    console.error("[ticket-reader] respuesta que no es JSON", model);
    return { ok: false, error: "invalid_output" };
  }

  const parsed = ticketReadingSchema.safeParse(content);
  if (!parsed.success) {
    console.error("[ticket-reader] JSON fuera del esquema", model, parsed.error.issues.slice(0, 3));
    return { ok: false, error: "invalid_output" };
  }
  return { ok: true, reading: parsed.data };
}
