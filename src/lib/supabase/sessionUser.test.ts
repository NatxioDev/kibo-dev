import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { getSessionUser } from "./sessionUser";

function clientWith(result: unknown) {
  return { auth: { getClaims: async () => result } } as unknown as SupabaseClient;
}

describe("getSessionUser", () => {
  it("devuelve id y email del JWT", async () => {
    const user = await getSessionUser(
      clientWith({ data: { claims: { sub: "u1", email: "a@b.co" } }, error: null }),
    );
    expect(user).toEqual({ id: "u1", email: "a@b.co" });
  });

  it("sin email queda en null", async () => {
    const user = await getSessionUser(
      clientWith({ data: { claims: { sub: "u1", email: "" } }, error: null }),
    );
    expect(user).toEqual({ id: "u1", email: null });
  });

  it("sin sesión o con error devuelve null", async () => {
    expect(await getSessionUser(clientWith({ data: null, error: null }))).toBeNull();
    expect(
      await getSessionUser(
        clientWith({ data: { claims: { sub: "u1" } }, error: new Error("jwt") }),
      ),
    ).toBeNull();
  });
});
