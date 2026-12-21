import type { TicketReading } from "./ticketReading";

/**
 * Puerto para leer la foto de un ticket. Cada proveedor de IA (AI Gateway,
 * Gemini directo, …) es un adaptador en infrastructure/ai que lo implementa.
 * La ruta no sabe qué proveedor ni qué modelo hay detrás.
 */
export type TicketReadError = "model_failed" | "invalid_output";

export type TicketReadResult =
  | { ok: true; reading: TicketReading }
  | { ok: false; error: TicketReadError };

export interface TicketReader {
  /** "proveedor:modelo", solo para logs. */
  readonly label: string;
  /** Lee una foto en data URL (JPEG, PNG o WEBP). La foto no se guarda. */
  read(imageDataUrl: string, options: { timeoutMs: number }): Promise<TicketReadResult>;
}
