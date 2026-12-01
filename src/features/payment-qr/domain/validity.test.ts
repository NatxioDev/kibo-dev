import { describe, expect, it } from "vitest";
import { addMonthsToIsoDate } from "@/features/payment-qr/domain/validity";

describe("addMonthsToIsoDate", () => {
  it("suma meses y recorta al último día del mes destino", () => {
    expect(addMonthsToIsoDate("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsToIsoDate("2026-11-30", 3)).toBe("2027-02-28");
    expect(addMonthsToIsoDate("2026-11-15", 1)).toBe("2026-12-15");
    expect(addMonthsToIsoDate("2026-12-31", 12)).toBe("2027-12-31");
  });

  it("devuelve vacío con una fecha inválida", () => {
    expect(addMonthsToIsoDate("", 1)).toBe("");
    expect(addMonthsToIsoDate("ayer", 1)).toBe("");
  });
});
