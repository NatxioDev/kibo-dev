import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyOtp = vi.hoisted(() => vi.fn());
const exchangeCodeForSession = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp, exchangeCodeForSession } }),
}));

import { GET } from "./route";

function location(response: Response) {
  const url = new URL(response.headers.get("location") ?? "");
  return url.pathname + url.search;
}

describe("/auth/confirm", () => {
  beforeEach(() => {
    verifyOtp.mockReset();
    exchangeCodeForSession.mockReset();
  });

  it("confirma la cuenta con token_hash y vuelve al destino", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const response = await GET(
      new NextRequest(
        "https://usekibo.app/auth/confirm?token_hash=abc&type=email&next=/friends",
      ),
    );
    expect(verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: "abc" });
    expect(location(response)).toBe("/friends");
  });

  it("manda la recuperación a crear contraseña nueva", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const response = await GET(
      new NextRequest("https://usekibo.app/auth/confirm?token_hash=abc&type=recovery"),
    );
    expect(location(response)).toBe("/auth/new-password");
  });

  it("acepta el code de PKCE de las plantillas por defecto", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await GET(
      new NextRequest("https://usekibo.app/auth/confirm?code=xyz&flow=recovery"),
    );
    expect(exchangeCodeForSession).toHaveBeenCalledWith("xyz");
    expect(location(response)).toBe("/auth/new-password");
  });

  it("ignora tipos desconocidos y destinos externos", async () => {
    const response = await GET(
      new NextRequest(
        "https://usekibo.app/auth/confirm?token_hash=abc&type=sms&next=https://evil.example",
      ),
    );
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(location(response)).toBe("/login?error=link");
  });

  it("devuelve a pedir otro enlace si la recuperación expiró", async () => {
    verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    const response = await GET(
      new NextRequest("https://usekibo.app/auth/confirm?token_hash=abc&type=recovery"),
    );
    expect(location(response)).toBe("/login/forgot?error=expired");
  });
});
