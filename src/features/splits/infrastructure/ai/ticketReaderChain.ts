/**
 * Qué proveedores y modelos leen los tickets, y en qué orden se prueban.
 * Sin dependencias de servidor para poder testearlo.
 *
 * TICKET_READERS="gateway:minimax/minimax-m3.1-flash,gemini:gemini-3.8-flash"
 */
export const TICKET_READER_PROVIDERS = ["gateway", "gemini"] as const;
export type TicketReaderProvider = (typeof TICKET_READER_PROVIDERS)[number];
export type TicketReaderSpec = { provider: TicketReaderProvider; model: string };

/** Lo que funciona hoy en el plan gratis de AI Gateway (21 dic 2026). */
export const DEFAULT_TICKET_READERS: TicketReaderSpec[] = [
  { provider: "gateway", model: "minimax/minimax-m3.1-flash" },
  { provider: "gateway", model: "alibaba/qwen3.7-flash" },
];

/** Más intentos no entran en el minuto que tiene la ruta. */
export const MAX_TICKET_READERS = 3;

function isProvider(value: string): value is TicketReaderProvider {
  return (TICKET_READER_PROVIDERS as readonly string[]).includes(value);
}

/** Lee "proveedor:modelo,proveedor:modelo". Ignora lo que no entiende y los repetidos. */
export function parseTicketReaderChain(value: string | undefined): TicketReaderSpec[] {
  const specs: TicketReaderSpec[] = [];
  for (const raw of (value ?? "").split(",")) {
    const entry = raw.trim();
    const colon = entry.indexOf(":");
    if (colon <= 0) {
      if (entry) console.warn("[ticket-reader] entrada sin proveedor en TICKET_READERS:", entry);
      continue;
    }
    const provider = entry.slice(0, colon).trim().toLowerCase();
    const model = entry.slice(colon + 1).trim();
    if (!isProvider(provider) || !model) {
      console.warn("[ticket-reader] proveedor desconocido en TICKET_READERS:", provider);
      continue;
    }
    if (!specs.some((spec) => spec.provider === provider && spec.model === model)) {
      specs.push({ provider, model });
    }
  }
  return specs.slice(0, MAX_TICKET_READERS);
}

/**
 * TICKET_READERS manda. Si no está, siguen valiendo TICKET_READER_MODEL y
 * TICKET_READER_RETRY_MODEL (modelos de AI Gateway); si tampoco, los de fábrica.
 */
export function resolveTicketReaderChain(env: {
  TICKET_READERS?: string;
  TICKET_READER_MODEL?: string;
  TICKET_READER_RETRY_MODEL?: string;
}): TicketReaderSpec[] {
  const chain = parseTicketReaderChain(env.TICKET_READERS);
  if (chain.length > 0) return chain;

  const legacy = [env.TICKET_READER_MODEL, env.TICKET_READER_RETRY_MODEL]
    .map((model) => model?.trim())
    .filter((model): model is string => Boolean(model))
    .map((model) => `gateway:${model}`)
    .join(",");
  const fromLegacy = parseTicketReaderChain(legacy);
  return fromLegacy.length > 0 ? fromLegacy : DEFAULT_TICKET_READERS;
}
