import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const drain = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("@/features/payment-qr/infrastructure/purgePaymentQrQueue", () => ({
  drainPaymentQrPurgeQueue: drain,
}));

import { GET, POST } from "./route";

const URL_CRON = "https://usekibo.app/api/cron/purge-payment-qr";

function request(authorization?: string, method = "GET") {
  return new Request(URL_CRON, {
    method,
    headers: authorization ? { authorization } : {},
  });
}

describe("cron de purga de QR de cobro", () => {
  beforeEach(() => {
    drain.mockReset();
    drain.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("responde 404 si CRON_SECRET no está configurado", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await GET(request("Bearer algo"));
    expect(response.status).toBe(404);
    expect(drain).not.toHaveBeenCalled();
  });

  it("responde 401 sin el secreto correcto", async () => {
    vi.stubEnv("CRON_SECRET", "secreto");
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("Bearer otro"))).status).toBe(401);
    expect(drain).not.toHaveBeenCalled();
  });

  it("purga con el Bearer que manda Vercel Cron", async () => {
    vi.stubEnv("CRON_SECRET", "secreto");
    const response = await GET(request("Bearer secreto"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(drain).toHaveBeenCalledTimes(1);
  });

  it("acepta POST con el mismo secreto", async () => {
    vi.stubEnv("CRON_SECRET", "secreto");
    const response = await POST(request("Bearer secreto", "POST"));
    expect(response.status).toBe(200);
    expect(drain).toHaveBeenCalledTimes(1);
  });
});
