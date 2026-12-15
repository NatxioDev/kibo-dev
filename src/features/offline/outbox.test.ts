import { describe, expect, it, vi } from "vitest";
import {
  OUTBOX_ENDPOINT,
  OUTBOX_MAX_ATTEMPTS,
  type OutboxItem,
  type OutboxStore,
  flushOutboxWith,
} from "./outbox";

function item(id: string, overrides: Partial<OutboxItem> = {}): OutboxItem {
  return {
    id,
    userId: "user-1",
    createdAt: `2026-12-15T10:00:0${id.length}Z`,
    values: {
      type: "EXPENSE",
      amount: 12.5,
      currency: "BOB",
      date: "2026-12-15",
      account_id: null,
      category_id: null,
      payment_method_id: null,
      merchant: "Súper",
      description: null,
    },
    display: { icon: "🛒", title: "Súper" },
    status: "pending",
    error: null,
    attempts: 0,
    ...overrides,
  };
}

function memoryStore(initial: OutboxItem[]) {
  const items = new Map(initial.map((entry) => [entry.id, entry]));
  const store: OutboxStore = {
    list: async () => [...items.values()],
    remove: async (id) => items.delete(id),
    update: async (entry) => {
      items.set(entry.id, entry);
    },
  };
  return { store, items };
}

function respond(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fetchReturning(...responses: Array<Response | Error>) {
  const queue = [...responses];
  return vi.fn<typeof fetch>(async () => {
    const next = queue.shift();
    if (!next) throw new Error("sin respuesta preparada");
    if (next instanceof Error) throw next;
    return next;
  });
}

describe("flushOutboxWith", () => {
  it("sube cada movimiento con su id y lo saca de la cola", async () => {
    const { store, items } = memoryStore([item("a"), item("bb")]);
    const fetchImpl = fetchReturning(respond(200, { id: "a" }), respond(200, { id: "bb" }));

    const result = await flushOutboxWith(store, fetchImpl);

    expect(result).toEqual({ uploaded: 2, failed: 0, stoppedBy: null });
    expect(items.size).toBe(0);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(OUTBOX_ENDPOINT);
    expect(init?.redirect).toBe("manual");
    expect(JSON.parse(String(init?.body))).toEqual({
      id: "a",
      userId: "user-1",
      values: item("a").values,
    });
  });

  it("no cuenta dos veces lo que ya subió otro contexto", async () => {
    const { store } = memoryStore([item("a")]);
    const result = await flushOutboxWith(
      { ...store, remove: async () => false },
      fetchReturning(respond(200)),
    );
    expect(result.uploaded).toBe(0);
  });

  it("sin red corta y deja todo en espera", async () => {
    const { store, items } = memoryStore([item("a"), item("bb")]);
    const result = await flushOutboxWith(store, fetchReturning(new TypeError("Failed to fetch")));

    expect(result.stoppedBy).toBe("offline");
    expect([...items.values()].every((entry) => entry.status === "pending")).toBe(true);
  });

  it("si el proxy redirige al login, la sesión venció y no se toca nada", async () => {
    const { store, items } = memoryStore([item("a")]);
    const redirect = { type: "opaqueredirect", status: 0, ok: false } as Response;

    const result = await flushOutboxWith(store, fetchReturning(redirect));

    expect(result.stoppedBy).toBe("session");
    expect(items.get("a")?.status).toBe("pending");
  });

  it("con 401 también espera a que vuelva la sesión", async () => {
    const { store, items } = memoryStore([item("a")]);
    const result = await flushOutboxWith(store, fetchReturning(respond(401)));
    expect(result.stoppedBy).toBe("session");
    expect(items.get("a")?.attempts).toBe(0);
  });

  it("salta lo que es de otra cuenta y sigue con el resto", async () => {
    const { store, items } = memoryStore([item("a"), item("bb")]);
    const result = await flushOutboxWith(store, fetchReturning(respond(409), respond(200)));

    expect(result).toEqual({ uploaded: 1, failed: 0, stoppedBy: null });
    expect(items.get("a")?.status).toBe("pending");
    expect(items.has("bb")).toBe(false);
  });

  it("marca con el error del servidor lo que no se puede guardar así", async () => {
    const { store, items } = memoryStore([item("a"), item("bb")]);
    const result = await flushOutboxWith(
      store,
      fetchReturning(
        respond(422, { error: "La cuenta seleccionada no está disponible." }),
        respond(200),
      ),
    );

    expect(result).toEqual({ uploaded: 1, failed: 1, stoppedBy: null });
    expect(items.get("a")).toMatchObject({
      status: "failed",
      error: "La cuenta seleccionada no está disponible.",
    });
  });

  it("con un error del servidor suma un intento y corta", async () => {
    const { store, items } = memoryStore([item("a"), item("bb")]);
    const fetchImpl = fetchReturning(respond(500));

    const result = await flushOutboxWith(store, fetchImpl);

    expect(result.stoppedBy).toBe("server");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(items.get("a")).toMatchObject({ status: "pending", attempts: 1 });
  });

  it("después de varios errores seguidos lo deja para que el usuario decida", async () => {
    const { store, items } = memoryStore([item("a", { attempts: OUTBOX_MAX_ATTEMPTS - 1 })]);
    const result = await flushOutboxWith(store, fetchReturning(respond(503)));

    expect(result.failed).toBe(1);
    expect(items.get("a")).toMatchObject({ status: "failed", attempts: OUTBOX_MAX_ATTEMPTS });
  });

  it("no reintenta solo lo que ya falló", async () => {
    const { store } = memoryStore([item("a", { status: "failed", error: "x" })]);
    const fetchImpl = fetchReturning();
    const result = await flushOutboxWith(store, fetchImpl);

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result).toEqual({ uploaded: 0, failed: 0, stoppedBy: null });
  });
});
