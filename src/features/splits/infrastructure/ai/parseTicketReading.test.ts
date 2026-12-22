import { describe, expect, it, vi } from "vitest";
import { parseTicketReading, splitDataUrl } from "./parseTicketReading";

vi.spyOn(console, "error").mockImplementation(() => {});

const reading = {
  is_receipt: true,
  currency: "BOB",
  merchant: "El Patio",
  items: [{ name: "Silpancho", quantity: 1, unit_price: 48, line_total: 48 }],
  charges: [],
  printed_total: 48,
};

describe("parseTicketReading", () => {
  it("acepta el objeto, con o sin ```json", () => {
    expect(parseTicketReading(JSON.stringify(reading), "t")).toEqual({ ok: true, reading });
    expect(parseTicketReading("```json\n" + JSON.stringify(reading) + "\n```", "t")).toEqual({ ok: true, reading });
  });

  it("acepta un arreglo con un solo objeto, como responde Qwen", () => {
    expect(parseTicketReading(JSON.stringify([reading]), "t")).toEqual({ ok: true, reading });
  });

  it("rechaza vacío, texto que no es JSON y JSON fuera del esquema", () => {
    expect(parseTicketReading(null, "t")).toEqual({ ok: false, error: "invalid_output" });
    expect(parseTicketReading("no sé", "t")).toEqual({ ok: false, error: "invalid_output" });
    expect(parseTicketReading(JSON.stringify([reading, reading]), "t")).toEqual({ ok: false, error: "invalid_output" });
    expect(parseTicketReading(JSON.stringify({ ...reading, items: "x" }), "t")).toEqual({ ok: false, error: "invalid_output" });
  });
});

describe("splitDataUrl", () => {
  it("separa el tipo y los datos de una imagen", () => {
    expect(splitDataUrl("data:image/jpeg;base64,QUJD")).toEqual({ mimeType: "image/jpeg", data: "QUJD" });
    expect(splitDataUrl("data:text/plain;base64,QUJD")).toBeNull();
  });
});
