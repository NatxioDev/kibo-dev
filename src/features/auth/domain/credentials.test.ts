import { describe, expect, it } from "vitest";
import {
  normalizeEmail,
  validateEmail,
  validateNewPassword,
  validatePassword,
} from "@/features/auth/domain/credentials";

describe("credenciales de mail", () => {
  it("normaliza el mail sin espacios y en minúsculas", () => {
    expect(normalizeEmail("  Nacho@Ejemplo.COM ")).toBe("nacho@ejemplo.com");
  });

  it("acepta un mail válido y rechaza vacíos o mal formados", () => {
    expect(validateEmail("ana@kibo.app")).toBeNull();
    expect(validateEmail("   ")).toBe("Escribe tu mail.");
    expect(validateEmail("ana@kibo")).toBe("Ese mail no parece válido.");
    expect(validateEmail("ana kibo@x.com")).toBe("Ese mail no parece válido.");
  });

  it("pide al menos 8 caracteres y como mucho 72 bytes", () => {
    expect(validatePassword("")).toBe("Escribe una contraseña.");
    expect(validatePassword("1234567")).toContain("al menos 8");
    expect(validatePassword("12345678")).toBeNull();
    expect(validatePassword("ñ".repeat(37))).toContain("hasta 72");
  });

  it("marca la confirmación cuando no coincide", () => {
    expect(validateNewPassword("12345678", "12345678")).toBeNull();
    expect(validateNewPassword("12345678", "87654321")).toEqual({
      confirmation: "Las contraseñas no coinciden.",
    });
    expect(validateNewPassword("123", "123")).toHaveProperty("password");
  });
});
