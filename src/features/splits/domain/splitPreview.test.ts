import { describe, expect, it } from "vitest";
import {
  formatPercentInput,
  parseDecimalInput,
  percentDraftAmounts,
  previewSplit,
  sanitizePercentInput,
  type SplitPreviewInput,
} from "./splitPreview";

const base: SplitPreviewInput = {
  totalAmount: 240,
  mode: "equal",
  payerConsumes: true,
  friendIds: ["ana", "leo"],
  payerAmount: "",
  friendAmounts: {},
  payerPercent: "",
  friendPercents: {},
};

describe("previewSplit", () => {
  it("en partes iguales dice cuánto te deben", () => {
    const preview = previewSplit(base);
    expect(preview.payerCents).toBe(8000);
    expect(preview.friends).toEqual([
      { id: "ana", cents: 8000 },
      { id: "leo", cents: 8000 },
    ]);
    expect(preview.owedCents).toBe(16000);
  });

  it("sin total o sin amigos no reparte", () => {
    expect(previewSplit({ ...base, totalAmount: 0 }).owedCents).toBe(0);
    expect(previewSplit({ ...base, friendIds: [] }).friends).toEqual([]);
  });

  it("en porcentaje usa tu parte primero y avisa lo que falta", () => {
    const preview = previewSplit({
      ...base,
      mode: "percent",
      payerPercent: "50",
      friendPercents: { ana: "25", leo: "25" },
    });
    expect(preview.payerCents).toBe(12000);
    expect(preview.owedCents).toBe(12000);
    expect(preview.remainingBasisPoints).toBe(0);

    const short = previewSplit({
      ...base,
      mode: "percent",
      payerPercent: "50",
      friendPercents: { ana: "20,5" },
    });
    expect(short.remainingBasisPoints).toBe(2950);
  });

  it("en porcentaje sin tu parte reparte solo entre amigos", () => {
    const preview = previewSplit({
      ...base,
      payerConsumes: false,
      mode: "percent",
      friendPercents: { ana: "60", leo: "40" },
    });
    expect(preview.payerCents).toBe(0);
    expect(preview.friends).toEqual([
      { id: "ana", cents: 14400 },
      { id: "leo", cents: 9600 },
    ]);
  });

  it("en montos dice cuánto falta para el total", () => {
    const preview = previewSplit({
      ...base,
      mode: "custom",
      payerAmount: "100",
      friendAmounts: { ana: "40" },
    });
    expect(preview.owedCents).toBe(4000);
    expect(preview.remainingCents).toBe(10000);
  });
});

describe("percentDraftAmounts", () => {
  it("pasa porcentajes a montos que suman el total", () => {
    const draft = percentDraftAmounts({
      ...base,
      totalAmount: 100,
      payerPercent: "33,34",
      friendPercents: { ana: "33,33", leo: "33,33" },
    });
    expect(draft.payerAmount).toBe(33.34);
    expect(draft.friendAmounts).toEqual([
      { userId: "ana", amount: 33.33 },
      { userId: "leo", amount: 33.33 },
    ]);
  });
});

describe("campos de porcentaje", () => {
  it("lee coma o punto como decimal", () => {
    expect(parseDecimalInput("12,5")).toBe(12.5);
    expect(parseDecimalInput("12.5")).toBe(12.5);
    expect(parseDecimalInput("")).toBe(0);
    expect(parseDecimalInput("abc")).toBe(0);
  });

  it("limpia lo escrito a hasta 3 enteros y 2 decimales", () => {
    expect(sanitizePercentInput("33,333")).toBe("33,33");
    expect(sanitizePercentInput("12a.5%")).toBe("12.5");
    expect(sanitizePercentInput("1000")).toBe("100");
  });

  it("muestra los porcentajes con coma", () => {
    expect(formatPercentInput(33.34)).toBe("33,34");
    expect(formatPercentInput(50)).toBe("50");
  });
});
