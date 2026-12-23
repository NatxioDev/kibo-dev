import { describe, expect, it } from "vitest";
import {
  MAX_FREQUENT_CHIPS,
  filterMerchants,
  merchantScore,
  normalizeMerchant,
  rankMerchants,
} from "@/features/merchants/domain/rankMerchants";
import type { MerchantOption, MerchantSignal } from "@/features/merchants/domain/models";

const TODAY = new Date("2026-12-23T15:00:00Z");

function signal(
  displayName: string,
  overrides: Partial<MerchantSignal> = {},
): MerchantSignal {
  return {
    key: normalizeMerchant(displayName),
    displayName,
    uses: 2,
    lastUsedAt: "2026-12-20",
    activeMonths: 1,
    uses90d: 2,
    totalExpenses: 20,
    ...overrides,
  };
}

function option(name: string): MerchantOption {
  return { key: normalizeMerchant(name), name, uses: 1 };
}

describe("normalizeMerchant", () => {
  it("quita tildes, mayúsculas y espacios de más", () => {
    expect(normalizeMerchant("  Café   Típico ")).toBe("cafe tipico");
    expect(normalizeMerchant("PEÑA")).toBe("pena");
  });
});

describe("merchantScore", () => {
  it("baja a la mitad los usos cada 30 días desde el último", () => {
    const fresh = signal("A", { uses: 4, lastUsedAt: "2026-12-23", activeMonths: 0 });
    const old = signal("B", { uses: 4, lastUsedAt: "2026-11-23", activeMonths: 0 });
    expect(merchantScore(fresh, TODAY)).toBeCloseTo(4);
    expect(merchantScore(old, TODAY)).toBeCloseTo(2);
  });

  it("suma medio punto por cada mes activo", () => {
    const base = signal("A", { uses: 1, lastUsedAt: "2026-12-23", activeMonths: 0 });
    const regular = { ...base, activeMonths: 4 };
    expect(merchantScore(regular, TODAY) - merchantScore(base, TODAY)).toBeCloseTo(2);
  });

  it("no premia fechas futuras por encima de hoy", () => {
    const future = signal("A", { uses: 3, lastUsedAt: "2027-01-10", activeMonths: 0 });
    expect(merchantScore(future, TODAY)).toBeCloseTo(3);
  });
});

describe("rankMerchants", () => {
  it("no muestra chips con menos de 5 gastos", () => {
    const result = rankMerchants([signal("Hipermaxi", { uses: 3, totalExpenses: 4 })], TODAY);
    expect(result.frequent).toEqual([]);
    expect(result.known.map((item) => item.name)).toEqual(["Hipermaxi"]);
  });

  it("deja fuera de los chips a los comercios usados una sola vez", () => {
    const result = rankMerchants(
      [signal("Hipermaxi", { uses: 5 }), signal("Ketal", { uses: 1 })],
      TODAY,
    );
    expect(result.frequent.map((item) => item.name)).toEqual(["Hipermaxi"]);
    expect(result.known.map((item) => item.name)).toEqual(["Hipermaxi", "Ketal"]);
  });

  it("muestra como máximo 5 chips", () => {
    const signals = ["A", "B", "C", "D", "E", "F", "G"].map((name, index) =>
      signal(name, { uses: 10 - index }),
    );
    const result = rankMerchants(signals, TODAY);
    expect(result.frequent).toHaveLength(MAX_FREQUENT_CHIPS);
    expect(result.frequent.map((item) => item.name)).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("pone primero lo reciente aunque tenga menos usos", () => {
    const result = rankMerchants(
      [
        signal("Viejo", { uses: 6, lastUsedAt: "2026-08-01", activeMonths: 1 }),
        signal("Nuevo", { uses: 3, lastUsedAt: "2026-12-22", activeMonths: 1 }),
      ],
      TODAY,
    );
    expect(result.frequent.map((item) => item.name)).toEqual(["Nuevo", "Viejo"]);
  });

  it("con el mismo puntaje gana el usado más recientemente", () => {
    const result = rankMerchants(
      [
        signal("Antes", { uses: 2, lastUsedAt: "2026-11-23", activeMonths: 1 }),
        signal("Ahora", { uses: 1, lastUsedAt: "2026-12-23", activeMonths: 1 }),
      ],
      TODAY,
    );
    expect(result.known.map((item) => item.name)).toEqual(["Ahora", "Antes"]);
  });

  it("si empatan en todo, ordena por nombre", () => {
    const result = rankMerchants([signal("Zeta"), signal("Alfa")], TODAY);
    expect(result.known.map((item) => item.name)).toEqual(["Alfa", "Zeta"]);
  });

  it("ignora filas sin nombre", () => {
    const result = rankMerchants([signal("  ", { key: "" }), signal("Fidalga")], TODAY);
    expect(result.known.map((item) => item.name)).toEqual(["Fidalga"]);
  });
});

describe("filterMerchants", () => {
  const options = ["Hipermaxi", "Hiper Pan", "Café Típico", "Farmacorp", "La Hiperbólica"].map(
    option,
  );

  it("pone primero los que empiezan con lo escrito y después los que lo contienen", () => {
    expect(filterMerchants(options, "hiper").map((item) => item.name)).toEqual([
      "Hipermaxi",
      "Hiper Pan",
      "La Hiperbólica",
    ]);
  });

  it("no distingue tildes ni mayúsculas", () => {
    expect(filterMerchants(options, "CAFE TIP").map((item) => item.name)).toEqual([
      "Café Típico",
    ]);
    expect(filterMerchants(options, "típico").map((item) => item.name)).toEqual([
      "Café Típico",
    ]);
  });

  it("no sugiere nada con el campo vacío ni repite lo ya escrito", () => {
    expect(filterMerchants(options, "  ")).toEqual([]);
    expect(filterMerchants(options, "farmacorp")).toEqual([]);
  });

  it("respeta el límite", () => {
    expect(filterMerchants(options, "a", 2)).toHaveLength(2);
  });
});
