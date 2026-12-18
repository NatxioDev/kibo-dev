import { describe, expect, it } from "vitest";
import { checkEmailPath, confirmUrl } from "@/features/auth/domain/emailLinks";

describe("enlaces de los mails", () => {
  it("arma el enlace de confirmación con el destino", () => {
    expect(confirmUrl("https://usekibo.app")).toBe(
      "https://usekibo.app/auth/confirm?flow=signup",
    );
    expect(confirmUrl("https://usekibo.app", { next: "/friends" })).toBe(
      "https://usekibo.app/auth/confirm?flow=signup&next=%2Ffriends",
    );
    expect(confirmUrl("https://usekibo.app", { flow: "recovery" })).toBe(
      "https://usekibo.app/auth/confirm?flow=recovery",
    );
  });

  it("siempre deja un parámetro para que la plantilla pueda sumar el token", () => {
    const withToken = `${confirmUrl("https://kibo-dev-git-x-cucho-corp.vercel.app")}&token_hash=abc&type=email`;
    const url = new URL(withToken);
    expect(url.origin).toBe("https://kibo-dev-git-x-cucho-corp.vercel.app");
    expect(url.pathname).toBe("/auth/confirm");
    expect(url.searchParams.get("token_hash")).toBe("abc");
    expect(url.searchParams.get("type")).toBe("email");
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
