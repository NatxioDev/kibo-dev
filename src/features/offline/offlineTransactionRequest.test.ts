import { describe, expect, it } from "vitest";
import {
  isSameOriginJsonRequest,
  offlineTransactionRequestSchema,
} from "./offlineTransactionRequest";

const ID = "6f1c2a8e-3b7d-4f9a-9c2e-1d5b7a3e8f01";
const USER = "0b9d4c1e-7a2f-4e3b-8d6c-5f1a2b3c4d5e";

const values = {
  type: "EXPENSE",
  amount: 12.5,
  currency: "BOB",
  date: "2026-12-15",
  account_id: null,
  category_id: null,
  payment_method_id: null,
  merchant: "Súper",
  description: null,
};

describe("offlineTransactionRequestSchema", () => {
  it("acepta lo que arma la cola", () => {
    const parsed = offlineTransactionRequestSchema.safeParse({ id: ID, userId: USER, values });
    expect(parsed.success).toBe(true);
  });

  it("exige un id uuid para no duplicar", () => {
    expect(
      offlineTransactionRequestSchema.safeParse({ id: "1", userId: USER, values }).success,
    ).toBe(false);
  });

  it("valida el movimiento con las mismas reglas que el formulario", () => {
    expect(
      offlineTransactionRequestSchema.safeParse({
        id: ID,
        userId: USER,
        values: { ...values, amount: 1.234 },
      }).success,
    ).toBe(false);
  });
});

describe("isSameOriginJsonRequest", () => {
  const url = "https://usekibo.app/api/transactions/offline";

  it("acepta JSON sin Origin o con el propio", () => {
    expect(isSameOriginJsonRequest(new Headers({ "content-type": "application/json" }), url)).toBe(true);
    expect(
      isSameOriginJsonRequest(
        new Headers({ "content-type": "application/json", origin: "https://usekibo.app" }),
        url,
      ),
    ).toBe(true);
  });

  it("rechaza otro origen o un formulario", () => {
    expect(
      isSameOriginJsonRequest(
        new Headers({ "content-type": "application/json", origin: "https://otro.example" }),
        url,
      ),
    ).toBe(false);
    expect(
      isSameOriginJsonRequest(
        new Headers({ "content-type": "application/x-www-form-urlencoded" }),
        url,
      ),
    ).toBe(false);
  });
});
