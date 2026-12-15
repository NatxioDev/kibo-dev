import { describe, expect, it } from "vitest";
import {
  compareExpenses,
  describeComparison,
  getComparisonRange,
} from "./comparison";

const NOW = new Date(2026, 11, 15, 12);

function expense(amount: number, date: string) {
  return { type: "EXPENSE", amount, date };
}

describe("getComparisonRange", () => {
  it("compara este mes con el mes anterior hasta el mismo día", () => {
    expect(getComparisonRange("this_month", NOW)).toEqual({
      from: "2026-11-01",
      to: "2026-11-15",
      monthIndex: 10,
      toDate: true,
    });
  });

  it("recorta al último día cuando el mes anterior es más corto", () => {
    const range = getComparisonRange("this_month", new Date(2026, 2, 31, 12));
    expect(range?.to).toBe("2026-02-28");
  });

  it("compara el mes pasado con el mes completo anterior", () => {
    expect(getComparisonRange("last_month", NOW)).toEqual({
      from: "2026-10-01",
      to: "2026-10-31",
      monthIndex: 9,
      toDate: false,
    });
  });

  it("cruza el año en enero", () => {
    const range = getComparisonRange("this_month", new Date(2027, 0, 10, 12));
    expect(range).toMatchObject({ from: "2026-12-01", to: "2026-12-10" });
  });

  it("no compara los últimos 3 meses", () => {
    expect(getComparisonRange("last_3_months", NOW)).toBeNull();
  });
});

describe("compareExpenses", () => {
  const range = getComparisonRange("this_month", NOW)!;

  it("calcula la variación contra el tramo anterior", () => {
    const result = compareExpenses(
      920,
      [
        expense(600, "2026-11-03"),
        expense(400, "2026-11-15"),
        expense(999, "2026-11-20"),
        { type: "INCOME", amount: 5000, date: "2026-11-05" },
      ],
      range,
    );
    expect(result).toEqual({ percent: -8, previousMonth: "noviembre", toDate: true });
  });

  it("devuelve null si no hubo gasto antes o ahora", () => {
    expect(compareExpenses(100, [], range)).toBeNull();
    expect(compareExpenses(0, [expense(50, "2026-11-02")], range)).toBeNull();
  });
});

describe("describeComparison", () => {
  it("arma la frase en voz de Kibo", () => {
    expect(
      describeComparison({ percent: -8, previousMonth: "noviembre", toDate: true }),
    ).toBe("Gastaste 8% menos que en noviembre a esta altura del mes");
    expect(
      describeComparison({ percent: 12, previousMonth: "octubre", toDate: false }),
    ).toBe("Gastaste 12% más que en octubre");
    expect(
      describeComparison({ percent: 0, previousMonth: "octubre", toDate: false }),
    ).toBe("Gastaste lo mismo que en octubre");
  });
});
