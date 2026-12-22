import { z } from "zod";
import { lineTotalCents } from "./itemizedSplit";
import { toCents } from "./splitAmount";

/**
 * Lo que devuelve el modelo al leer un ticket (KIBO-119). Los montos vienen en
 * la moneda del ticket, con punto decimal; null cuando no se lee.
 */
export const ticketReadingSchema = z.object({
  is_receipt: z.boolean(),
  currency: z.enum(["BOB", "USD"]).nullable(),
  merchant: z.string().max(120).nullable(),
  items: z
    .array(
      z.object({
        name: z.string().max(120),
        quantity: z.number().nullable(),
        unit_price: z.number().nullable(),
        line_total: z.number().nullable(),
      }),
    )
    .max(100),
  charges: z
    .array(
      z.object({
        kind: z.enum(["tip", "service", "cover", "discount", "tax", "other"]),
        label: z.string().max(120),
        amount: z.number().nullable(),
      }),
    )
    .max(10),
  printed_total: z.number().nullable(),
});

export type TicketReading = z.infer<typeof ticketReadingSchema>;

/** JSON Schema equivalente, para la salida estructurada del modelo. */
export const ticketReadingJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["is_receipt", "currency", "merchant", "items", "charges", "printed_total"],
  properties: {
    is_receipt: { type: "boolean" },
    currency: { type: ["string", "null"], enum: ["BOB", "USD", null] },
    merchant: { type: ["string", "null"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "quantity", "unit_price", "line_total"],
        properties: {
          name: { type: "string" },
          quantity: { type: ["number", "null"] },
          unit_price: { type: ["number", "null"] },
          line_total: { type: ["number", "null"] },
        },
      },
    },
    charges: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "label", "amount"],
        properties: {
          kind: { type: "string", enum: ["tip", "service", "cover", "discount", "tax", "other"] },
          label: { type: "string" },
          amount: { type: ["number", "null"] },
        },
      },
    },
    printed_total: { type: ["number", "null"] },
  },
} as const;

export const TICKET_READING_PROMPT = `Lees fotos de tickets, pre-cuentas o facturas de restaurantes y comercios, casi siempre de Bolivia (Bs).
Devuelve solo lo que se lee en la foto, sin inventar nada:
- items: cada línea de consumo, en el orden del ticket. name con el texto de la línea, pero legible (expande abreviaturas obvias: "CERV PAC 620" es "Cerveza Paceña 620"). quantity, unit_price y line_total como números con punto decimal. Si una línea dice "2 x 25,00" la cantidad es 2 y el precio unitario 25. Si algo no se lee, usa null.
- charges: propina, servicio, cubierto, descuentos, IVA o impuestos cobrados aparte. Nunca los pongas en items. El subtotal y el total no son charges.
- printed_total: el total final impreso, o null.
- No incluyas NIT, nombre del cliente, número de factura ni códigos.
- Si la foto no es un ticket, is_receipt es false y las listas van vacías.`;

export type ReadLine = {
  name: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  /** La cantidad por el precio no da el total de la línea, o faltó algún dato. */
  doubtful: boolean;
};

export type ReconciledTicket = {
  lines: ReadLine[];
  tipCents: number;
  /** Cargos que no son propina (cubierto, IVA aparte, otros) menos descuentos. */
  otherChargesCents: number;
  printedTotalCents: number | null;
  /** Total impreso menos lo leído (productos + cargos). 0 si cuadra o no hay total. */
  differenceCents: number;
  merchant: string | null;
};

function money(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  return toCents(value);
}

/** Pasa la lectura del modelo a líneas en centavos y verifica que cuadre. */
export function reconcileTicket(reading: TicketReading): ReconciledTicket {
  const lines: ReadLine[] = [];
  for (const item of reading.items) {
    const name = item.name.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) continue;
    const quantity = item.quantity != null && item.quantity > 0 ? Math.round(item.quantity * 1000) / 1000 : null;
    const unit = money(item.unit_price);
    const total = money(item.line_total);

    let q = quantity ?? 1;
    let unitCents = unit;
    let totalCents = total;
    if (totalCents == null && unitCents != null) totalCents = lineTotalCents(q, unitCents);
    if (unitCents == null && totalCents != null) unitCents = Math.round(totalCents / q);
    if (unitCents == null || totalCents == null || totalCents <= 0) {
      lines.push({ name, quantity: q, unitPriceCents: unitCents ?? 0, totalCents: totalCents ?? 0, doubtful: true });
      continue;
    }

    let doubtful = quantity == null || unit == null || total == null;
    if (lineTotalCents(q, unitCents) !== totalCents) {
      // El total de la línea manda; el precio unitario se ajusta y se avisa.
      doubtful = true;
      if (Number.isInteger(q) && q > 0 && totalCents % q === 0) {
        unitCents = totalCents / q;
      } else {
        q = 1;
        unitCents = totalCents;
      }
    }
    lines.push({ name, quantity: q, unitPriceCents: unitCents, totalCents, doubtful });
  }

  let tipCents = 0;
  let otherChargesCents = 0;
  for (const charge of reading.charges) {
    const cents = money(charge.amount);
    if (cents == null) continue;
    if (charge.kind === "tip" || charge.kind === "service") tipCents += cents;
    else if (charge.kind === "discount") otherChargesCents -= cents;
    else otherChargesCents += cents;
  }

  const printedTotalCents = money(reading.printed_total);
  const readCents = lines.reduce((acc, line) => acc + line.totalCents, 0) + tipCents + otherChargesCents;
  const differenceCents = printedTotalCents == null ? 0 : printedTotalCents - readCents;

  return {
    lines,
    tipCents,
    otherChargesCents,
    printedTotalCents,
    differenceCents,
    merchant: reading.merchant?.trim().slice(0, 80) || null,
  };
}

/** Una lectura sirve sin pedir otra si trae productos, ninguno dudoso y cuadra con el total. */
export function readingLooksRight(ticket: ReconciledTicket): boolean {
  return (
    ticket.lines.length > 0 &&
    ticket.lines.every((line) => !line.doubtful) &&
    ticket.differenceCents === 0
  );
}
