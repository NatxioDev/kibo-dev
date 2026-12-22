import { describe, expect, it } from "vitest";
import { readingLooksRight, reconcileTicket, ticketReadingSchema, type TicketReading } from "./ticketReading";

const base: TicketReading = {
  is_receipt: true,
  currency: "BOB",
  merchant: "La Casona",
  items: [
    { name: "Pique macho grande", quantity: 2, unit_price: 145, line_total: 290 },
    { name: "CERV  PAC 620", quantity: 6, unit_price: 28, line_total: 168 },
  ],
  charges: [],
  printed_total: 458,
};

describe("reconcileTicket", () => {
  it("pasa a centavos y cuadra con el total impreso", () => {
    const ticket = reconcileTicket(base);
    expect(ticket.lines).toEqual([
      { name: "Pique macho grande", quantity: 2, unitPriceCents: 14500, totalCents: 29000, doubtful: false },
      { name: "CERV PAC 620", quantity: 6, unitPriceCents: 2800, totalCents: 16800, doubtful: false },
    ]);
    expect(ticket.differenceCents).toBe(0);
    expect(readingLooksRight(ticket)).toBe(true);
  });

  it("marca la línea que no cuadra y avisa la diferencia con el total", () => {
    const ticket = reconcileTicket({
      ...base,
      items: [...base.items, { name: "Agua mineral", quantity: 4, unit_price: 14, line_total: 80 }],
      printed_total: 538,
    });
    const agua = ticket.lines[2];
    expect(agua.doubtful).toBe(true);
    expect(agua.totalCents).toBe(8000);
    expect(agua.unitPriceCents).toBe(2000);
    expect(ticket.differenceCents).toBe(0);
    expect(readingLooksRight(ticket)).toBe(false);
  });

  it("completa el precio o el total cuando falta uno", () => {
    const ticket = reconcileTicket({
      ...base,
      items: [
        { name: "Helado", quantity: 3, unit_price: null, line_total: 54 },
        { name: "Sopa", quantity: 2, unit_price: 30, line_total: null },
      ],
      printed_total: null,
    });
    expect(ticket.lines[0]).toMatchObject({ unitPriceCents: 1800, totalCents: 5400, doubtful: true });
    expect(ticket.lines[1]).toMatchObject({ unitPriceCents: 3000, totalCents: 6000, doubtful: true });
    expect(ticket.differenceCents).toBe(0);
  });

  it("separa propina, cargos y descuentos", () => {
    const ticket = reconcileTicket({
      ...base,
      charges: [
        { kind: "service", label: "Servicio 10%", amount: 45.8 },
        { kind: "discount", label: "Promo", amount: 20 },
        { kind: "cover", label: "Cubierto", amount: 10 },
      ],
      printed_total: 493.8,
    });
    expect(ticket.tipCents).toBe(4580);
    expect(ticket.otherChargesCents).toBe(-1000);
    expect(ticket.differenceCents).toBe(0);
  });

  it("calcula lo que falta para el total impreso", () => {
    const ticket = reconcileTicket({ ...base, printed_total: 482 });
    expect(ticket.differenceCents).toBe(2400);
  });

  it("ignora líneas sin nombre y marca las ilegibles", () => {
    const ticket = reconcileTicket({
      ...base,
      items: [
        { name: "  ", quantity: 1, unit_price: 10, line_total: 10 },
        { name: "Algo", quantity: null, unit_price: null, line_total: null },
      ],
      printed_total: null,
    });
    expect(ticket.lines).toHaveLength(1);
    expect(ticket.lines[0].doubtful).toBe(true);
  });
});

describe("ticketReadingSchema", () => {
  it("acepta la salida del modelo", () => {
    expect(ticketReadingSchema.safeParse(base).success).toBe(true);
  });

  it("rechaza cargos de tipo desconocido", () => {
    const result = ticketReadingSchema.safeParse({
      ...base,
      charges: [{ kind: "gift", label: "x", amount: 1 }],
    });
    expect(result.success).toBe(false);
  });
});
