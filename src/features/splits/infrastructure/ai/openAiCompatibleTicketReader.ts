import "server-only";
import { TICKET_READING_PROMPT, ticketReadingJsonSchema } from "@/features/splits/domain/ticketReading";
import type { TicketReader } from "@/features/splits/domain/ticketReader";
import { parseTicketReading } from "./parseTicketReading";

/**
 * Adaptador para cualquier API compatible con Chat Completions de OpenAI
 * (AI Gateway de Vercel, OpenRouter, la de OpenAI, …), con salida estructurada.
 */
export function openAiCompatibleTicketReader(config: {
  label: string;
  url: string;
  model: string;
  token: string;
}): TicketReader {
  return {
    label: config.label,
    async read(imageDataUrl, { timeoutMs }) {
      let response: Response;
      try {
        response = await fetch(config.url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: config.model,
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
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        console.error("[ticket-reader] fetch falló", config.label, error instanceof Error ? error.name : "unknown");
        return { ok: false, error: "model_failed" };
      }

      if (!response.ok) {
        // Solo el estado y el mensaje del proveedor: nunca la foto ni el token.
        const detail = await response.text().catch(() => "");
        console.error("[ticket-reader] el proveedor respondió", config.label, response.status, detail.slice(0, 500));
        return { ok: false, error: "model_failed" };
      }

      try {
        const json = (await response.json()) as {
          choices?: { message?: { content?: string | null } }[];
        };
        return parseTicketReading(json.choices?.[0]?.message?.content, config.label);
      } catch {
        console.error("[ticket-reader] respuesta que no es JSON", config.label);
        return { ok: false, error: "invalid_output" };
      }
    },
  };
}
