import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createServerClient = vi.hoisted(() => vi.fn());

vi.mock("@supabase/ssr", () => ({ createServerClient }));

import { ONBOARDED_COOKIE, updateSession } from "./proxy";

describe("updateSession", () => {
  beforeEach(() => {
    createServerClient.mockReset();
    createServerClient.mockReturnValue({
      auth: { getClaims: async () => ({ data: { claims: null } }) },
    });
  });

  it("deja pasar el cron de purga sin sesión ni redirect", async () => {
    const response = await updateSession(
      new NextRequest("https://usekibo.app/api/cron/purge-payment-qr"),
    );
    expect(response.headers.get("location")).toBeNull();
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("sigue mandando a /login una ruta privada sin sesión", async () => {
    const response = await updateSession(
      new NextRequest("https://usekibo.app/api/export/transactions"),
    );
    expect(response.status).toBe(307);
    const location = response.headers.get("location") ?? "";
    expect(new URL(location).pathname).toBe("/login");
  });

  describe("con sesión", () => {
    const profileQuery = vi.fn();

    function signedIn(username: string | null) {
      profileQuery.mockReset();
      profileQuery.mockResolvedValue({ data: { username } });
      createServerClient.mockReturnValue({
        auth: {
          getClaims: async () => ({ data: { claims: { sub: "user-1" } } }),
        },
        from: () => ({
          select: () => ({ eq: () => ({ maybeSingle: profileQuery }) }),
        }),
      });
    }

    function homeRequest(cookie?: string) {
      const request = new NextRequest("https://usekibo.app/");
      if (cookie) request.cookies.set(ONBOARDED_COOKIE, cookie);
      return request;
    }

    it("sin la marca consulta el perfil y la guarda", async () => {
      signedIn("nacho");
      const response = await updateSession(homeRequest());

      expect(profileQuery).toHaveBeenCalledTimes(1);
      expect(response.headers.get("location")).toBeNull();
      const cookie = response.cookies.get(ONBOARDED_COOKIE);
      expect(cookie?.value).toBe("user-1");
      expect(cookie?.httpOnly).toBe(true);
    });

    it("con la marca del mismo usuario no consulta el perfil", async () => {
      signedIn("nacho");
      const response = await updateSession(homeRequest("user-1"));

      expect(profileQuery).not.toHaveBeenCalled();
      expect(response.headers.get("location")).toBeNull();
      expect(response.cookies.get(ONBOARDED_COOKIE)).toBeUndefined();
    });

    it("con la marca de otra cuenta vuelve a consultar", async () => {
      signedIn(null);
      const response = await updateSession(homeRequest("user-2"));

      expect(profileQuery).toHaveBeenCalledTimes(1);
      expect(new URL(response.headers.get("location") ?? "").pathname).toBe(
        "/onboarding",
      );
      expect(response.cookies.get(ONBOARDED_COOKIE)).toBeUndefined();
    });

    it("al salir de /onboarding con username manda al inicio con la marca", async () => {
      signedIn("nacho");
      const response = await updateSession(
        new NextRequest("https://usekibo.app/onboarding"),
      );

      const location = response.headers.get("location") ?? "";
      expect(new URL(location).pathname).toBe("/");
      expect(response.cookies.get(ONBOARDED_COOKIE)?.value).toBe("user-1");
    });
  });
});
