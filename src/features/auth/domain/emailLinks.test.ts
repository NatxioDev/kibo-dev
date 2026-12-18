import { describe, expect, it } from "vitest";
import { checkEmailPath, confirmUrl } from "@/features/auth/domain/emailLinks";

describe("enlaces de los mails", () => {
  it("arma el enlace de confirmación con el destino", () => {
    expect(confirmUrl("https://usekibo.app")).toBe("https://usekibo.app/auth/confirm");
    expect(confirmUrl("https://usekibo.app", { next: "/friends" })).toBe(
      "https://usekibo.app/auth/confirm?next=%2Ffriends",
    );
    expect(confirmUrl("https://usekibo.app", { flow: "recovery" })).toBe(
      "https://usekibo.app/auth/confirm?flow=recovery",
    );
  });

  it("lleva el mail a la pantalla de revisa tu mail", () => {
    expect(checkEmailPath("ana+kibo@mail.com")).toBe(
      "/login/check-email?email=ana%2Bkibo%40mail.com",
    );
    expect(checkEmailPath("ana@mail.com", "/friends")).toBe(
      "/login/check-email?email=ana%40mail.com&next=%2Ffriends",
    );
  });
});
