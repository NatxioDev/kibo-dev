import { ticketReadingSchema } from "@/features/splits/domain/ticketReading";
import type { TicketReadResult } from "@/features/splits/domain/ticketReader";

function stripFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

/**
 * Convierte el texto que devolvió un modelo en una lectura válida, igual para
 * todos los adaptadores. Acepta el JSON entre ``` y un arreglo con un solo
 * objeto, que algunos modelos (Qwen) devuelven aunque se pida un objeto.
 */
export function parseTicketReading(text: string | null | undefined, label: string): TicketReadResult {
  if (!text) {
    console.error("[ticket-reader] respuesta sin texto", label);
    return { ok: false, error: "invalid_output" };
  }

  let content: unknown;
  try {
    content = JSON.parse(stripFences(text));
  } catch {
    console.error("[ticket-reader] respuesta que no es JSON", label);
    return { ok: false, error: "invalid_output" };
  }
  if (Array.isArray(content) && content.length === 1) content = content[0];

  const parsed = ticketReadingSchema.safeParse(content);
  if (!parsed.success) {
    console.error("[ticket-reader] JSON fuera del esquema", label, parsed.error.issues.slice(0, 3));
    return { ok: false, error: "invalid_output" };
  }
  return { ok: true, reading: parsed.data };
}

/** Separa `data:image/jpeg;base64,XXXX` en tipo y datos. */
export function splitDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  return match ? { mimeType: match[1], data: match[2] } : null;
}
