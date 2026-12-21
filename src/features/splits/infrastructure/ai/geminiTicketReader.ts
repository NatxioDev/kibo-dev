import "server-only";
import { TICKET_READING_PROMPT, ticketReadingJsonSchema } from "@/features/splits/domain/ticketReading";
import type { TicketReader } from "@/features/splits/domain/ticketReader";
import { parseTicketReading, splitDataUrl } from "./parseTicketReading";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";

/** Adaptador para la API de Gemini de Google, sin pasar por AI Gateway. */
export function geminiTicketReader(config: { model: string; apiKey: string }): TicketReader {
  const label = `gemini:${config.model}`;
  return {
    label,
    async read(imageDataUrl, { timeoutMs }) {
      const image = splitDataUrl(imageDataUrl);
      if (!image) return { ok: false, error: "invalid_output" };

      let response: Response;
      try {
        response = await fetch(`${GEMINI_URL}/${encodeURIComponent(config.model)}:generateContent`, {
          method: "POST",
          headers: {
            "x-goog-api-key": config.apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: TICKET_READING_PROMPT }] },
            contents: [
              {
                role: "user",
                parts: [
                  { text: "Lee este ticket." },
                  { inlineData: { mimeType: image.mimeType, data: image.data } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 4000,
              responseMimeType: "application/json",
              responseJsonSchema: ticketReadingJsonSchema,
            },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        console.error("[ticket-reader] fetch falló", label, error instanceof Error ? error.name : "unknown");
        return { ok: false, error: "model_failed" };
      }

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        console.error("[ticket-reader] el proveedor respondió", label, response.status, detail.slice(0, 500));
        return { ok: false, error: "model_failed" };
      }

      try {
        const json = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = json.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
        return parseTicketReading(text, label);
      } catch {
        console.error("[ticket-reader] respuesta que no es JSON", label);
        return { ok: false, error: "invalid_output" };
      }
    },
  };
}
