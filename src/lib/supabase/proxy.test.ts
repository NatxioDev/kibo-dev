import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createServerClient = vi.hoisted(() => vi.fn());

vi.mock("@supabase/ssr", () => ({ createServerClient }));

import { updateSession } from "./proxy";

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
});
