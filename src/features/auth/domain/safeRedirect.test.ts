import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/features/auth/domain/safeRedirect";

describe("safeInternalPath", () => {
  it("acepta cualquier ruta interna con sus params", () => {
    expect(safeInternalPath("/settings/qr")).toBe("/settings/qr");
    expect(safeInternalPath("/settings/qr?listo=1")).toBe("/settings/qr?listo=1");
    expect(safeInternalPath("/friends/payments?filtro=pendientes")).toBe(
      "/friends/payments?filtro=pendientes",
    );
    expect(safeInternalPath("/transactions/123#detalle")).toBe("/transactions/123#detalle");
  });

  it("ignora destinos externos y bucles de login", () => {
    expect(safeInternalPath("https://evil.example")).toBeNull();
    expect(safeInternalPath("//evil.example")).toBeNull();
    expect(safeInternalPath("/\\evil.example")).toBeNull();
    expect(safeInternalPath("/%5Cevil.example")).toBeNull();
    expect(safeInternalPath("/login?next=/friends")).toBeNull();
    expect(safeInternalPath("/auth/callback")).toBeNull();
    expect(safeInternalPath("")).toBeNull();
    expect(safeInternalPath(null)).toBeNull();
  });
});
