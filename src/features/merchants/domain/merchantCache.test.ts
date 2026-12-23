import { describe, expect, it } from "vitest";
import {
  MERCHANT_CACHE_VERSION,
  readableMerchantCache,
  toMerchantCache,
} from "@/features/merchants/domain/merchantCache";

const suggestions = {
  userId: "user-a",
  frequent: [{ key: "hipermaxi", name: "Hipermaxi", uses: 4 }],
  known: [
    { key: "hipermaxi", name: "Hipermaxi", uses: 4 },
    { key: "ketal", name: "Ketal", uses: 1 },
  ],
};

describe("toMerchantCache", () => {
  it("guarda de quién es y cuándo se guardó", () => {
    const cache = toMerchantCache(suggestions, new Date("2026-12-23T12:00:00Z"));
    expect(cache).toEqual({
      version: MERCHANT_CACHE_VERSION,
      userId: "user-a",
      savedAt: "2026-12-23T12:00:00.000Z",
      frequent: suggestions.frequent,
      known: suggestions.known,
    });
  });
});

describe("readableMerchantCache", () => {
  const cache = toMerchantCache(suggestions);

  it("usa la lista del mismo usuario", () => {
    expect(readableMerchantCache(cache, "user-a")?.known).toHaveLength(2);
  });

  it("usa la lista si no se sabe quién está (sin copia del inicio)", () => {
    expect(readableMerchantCache(cache, null)?.frequent).toHaveLength(1);
  });

  it("ignora la lista de otra cuenta", () => {
    expect(readableMerchantCache(cache, "user-b")).toBeNull();
  });

  it("ignora lo que no tiene la forma esperada", () => {
    expect(readableMerchantCache(null, null)).toBeNull();
    expect(readableMerchantCache("x", null)).toBeNull();
    expect(readableMerchantCache({ ...cache, version: 99 }, null)).toBeNull();
    expect(readableMerchantCache({ ...cache, userId: "" }, null)).toBeNull();
    expect(readableMerchantCache({ ...cache, known: "nope" }, null)).toBeNull();
  });

  it("descarta opciones rotas y deja las buenas", () => {
    const read = readableMerchantCache(
      { ...cache, known: [...cache.known, { key: 1, name: null }] },
      "user-a",
    );
    expect(read?.known.map((item) => item.name)).toEqual(["Hipermaxi", "Ketal"]);
  });
});
