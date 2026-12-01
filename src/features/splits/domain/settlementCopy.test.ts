import { describe, expect, it } from "vitest";
import { settlementPaymentCopy } from "./settlementCopy";

describe("settlementPaymentCopy", () => {
  it("nombra el pago saliente con el monto y la persona", () => {
    expect(
      settlementPaymentCopy({
        iPay: true,
        name: "Ana",
        amountLabel: "Bs 25,00",
      }),
    ).toEqual({
      trigger: "Pagar Bs 25,00",
      title: "Pagar a Ana",
      description: "Escanea el QR en la app de tu banco y avisa cuando hayas pagado.",
    });
  });

  it("nombra el registro de un pago recibido sin pedir QR", () => {
    expect(
      settlementPaymentCopy({
        iPay: false,
        name: "Ana",
        amountLabel: "Bs 25,00",
      }),
    ).toEqual({
      trigger: "Registrar que te pagó",
      title: "Registrar pago de Ana",
      description: "Registra el monto que Ana ya te pagó.",
    });
  });
});
