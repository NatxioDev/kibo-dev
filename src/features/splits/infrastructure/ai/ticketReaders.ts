import "server-only";
import type { TicketReader } from "@/features/splits/domain/ticketReader";
import { geminiTicketReader } from "./geminiTicketReader";
import { openAiCompatibleTicketReader } from "./openAiCompatibleTicketReader";
import { resolveTicketReaderChain, type TicketReaderSpec } from "./ticketReaderChain";

const AI_GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";

/**
 * Token para AI Gateway: en Vercel llega el OIDC del deployment en el header
 * `x-vercel-oidc-token`; en local sirve AI_GATEWAY_API_KEY o VERCEL_OIDC_TOKEN.
 */
function gatewayToken(headers: Headers): string | null {
  return (
    process.env.AI_GATEWAY_API_KEY ||
    headers.get("x-vercel-oidc-token") ||
    process.env.VERCEL_OIDC_TOKEN ||
    null
  );
}

/** Arma el adaptador de un proveedor, o null si falta su credencial. */
function buildReader(spec: TicketReaderSpec, headers: Headers): TicketReader | null {
  switch (spec.provider) {
    case "gateway": {
      const token = gatewayToken(headers);
      return token
        ? openAiCompatibleTicketReader({
            label: `gateway:${spec.model}`,
            url: AI_GATEWAY_URL,
            model: spec.model,
            token,
          })
        : null;
    }
    case "gemini": {
      const apiKey = process.env.GEMINI_API_KEY;
      return apiKey ? geminiTicketReader({ model: spec.model, apiKey }) : null;
    }
  }
}

/**
 * Los lectores configurados, en el orden en que se prueban. Los que no
 * tienen credencial quedan afuera; si no queda ninguno, la lectura no está
 * disponible.
 */
export function ticketReaders(headers: Headers): TicketReader[] {
  const readers: TicketReader[] = [];
  for (const spec of resolveTicketReaderChain({
    TICKET_READERS: process.env.TICKET_READERS,
    TICKET_READER_MODEL: process.env.TICKET_READER_MODEL,
    TICKET_READER_RETRY_MODEL: process.env.TICKET_READER_RETRY_MODEL,
  })) {
    const reader = buildReader(spec, headers);
    if (reader) readers.push(reader);
    else console.warn("[ticket-reader] sin credencial para", spec.provider, spec.model);
  }
  console.info("[ticket-reader] lectores:", readers.map((reader) => reader.label).join(", ") || "ninguno");
  return readers;
}
