import { describe, expect, it } from "vitest";
import { mapAuthError } from "@/features/auth/infrastructure/supabase/mapAuthError";

describe("mapAuthError con mail y contraseña", () => {
  it("traduce los códigos de Supabase más comunes", () => {
    expect(
      mapAuthError({ message: "Invalid login credentials", code: "invalid_credentials" }),
    ).toBe("El mail o la contraseña no coinciden.");
    expect(
      mapAuthError({ message: "Email not confirmed", code: "email_not_confirmed" }),
    ).toContain("Todavía no confirmaste tu mail");
    expect(
      mapAuthError({ message: "rate", code: "over_email_send_rate_limit" }),
    ).toContain("Espera unos minutos");
  });

  it("no confunde un error de mail con uno de Passkey", () => {
    expect(
      mapAuthError({ message: "captcha protection: request disallowed", code: "captcha_failed" }),
    ).toContain("eres una persona");
  });

  it("sigue cayendo en el mensaje genérico con códigos desconocidos", () => {
    expect(mapAuthError({ message: "boom", code: "something_new" })).toBe(
      "No pudimos completar la operación. Inténtalo de nuevo.",
    );
  });
});
