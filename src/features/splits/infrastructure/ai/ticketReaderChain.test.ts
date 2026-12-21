import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TICKET_READERS,
  MAX_TICKET_READERS,
  parseTicketReaderChain,
  resolveTicketReaderChain,
} from "./ticketReaderChain";

vi.spyOn(console, "warn").mockImplementation(() => {});

describe("parseTicketReaderChain", () => {
  it("lee proveedor y modelo en orden, aunque el modelo tenga barras o dos puntos", () => {
    expect(parseTicketReaderChain(" gateway:minimax/minimax-m3.1-flash , gemini:gemini-3.8-flash ")).toEqual([
      { provider: "gateway", model: "minimax/minimax-m3.1-flash" },
      { provider: "gemini", model: "gemini-3.8-flash" },
    ]);
    expect(parseTicketReaderChain("gateway:org/modelo:v2")).toEqual([{ provider: "gateway", model: "org/modelo:v2" }]);
  });

  it("ignora entradas sin proveedor, proveedores desconocidos y repetidos", () => {
    expect(
      parseTicketReaderChain("minimax-m3.1,foo:bar,gemini:,GEMINI:gemini-x,gemini:gemini-x"),
    ).toEqual([{ provider: "gemini", model: "gemini-x" }]);
  });

  it(`corta en ${MAX_TICKET_READERS} intentos`, () => {
    expect(parseTicketReaderChain("gemini:a,gemini:b,gemini:c,gemini:d")).toHaveLength(MAX_TICKET_READERS);
  });

  it("devuelve vacío sin valor", () => {
    expect(parseTicketReaderChain(undefined)).toEqual([]);
    expect(parseTicketReaderChain("")).toEqual([]);
  });
});

describe("resolveTicketReaderChain", () => {
  it("usa TICKET_READERS antes que las variables viejas", () => {
    expect(
      resolveTicketReaderChain({ TICKET_READERS: "gemini:gemini-x", TICKET_READER_MODEL: "otro/modelo" }),
    ).toEqual([{ provider: "gemini", model: "gemini-x" }]);
  });

  it("sigue leyendo TICKET_READER_MODEL y TICKET_READER_RETRY_MODEL como AI Gateway", () => {
    expect(
      resolveTicketReaderChain({
        TICKET_READER_MODEL: "minimax/minimax-m3.1-flash",
        TICKET_READER_RETRY_MODEL: "alibaba/qwen3.7-flash",
      }),
    ).toEqual([
      { provider: "gateway", model: "minimax/minimax-m3.1-flash" },
      { provider: "gateway", model: "alibaba/qwen3.7-flash" },
    ]);
  });

  it("cae a los de fábrica si no hay nada válido", () => {
    expect(resolveTicketReaderChain({})).toEqual(DEFAULT_TICKET_READERS);
    expect(resolveTicketReaderChain({ TICKET_READERS: "basura" })).toEqual(DEFAULT_TICKET_READERS);
  });
});
