import { describe, expect, it, vi } from "vitest";
import {
  UPDATE_CHECK_INTERVAL_MS,
  watchServiceWorkerUpdates,
} from "@/features/pwa/serviceWorkerUpdates";

function createTarget() {
  const handlers = new Map<string, () => void>();
  return {
    handlers,
    addEventListener: vi.fn((type: string, handler: () => void) => {
      handlers.set(type, handler);
    }),
    removeEventListener: vi.fn((type: string) => {
      handlers.delete(type);
    }),
    fire(type: string) {
      handlers.get(type)?.();
    },
  };
}

function setup({ controlled }: { controlled: boolean }) {
  const update = vi.fn().mockResolvedValue(undefined);
  const sw = {
    ...createTarget(),
    controller: controlled ? ({} as ServiceWorker) : null,
    getRegistration: vi.fn().mockResolvedValue({ update }),
  };
  const doc = { ...createTarget(), visibilityState: "visible" as DocumentVisibilityState };
  let time = 0;
  const onUpdateReady = vi.fn();
  const stop = watchServiceWorkerUpdates({
    serviceWorker: sw as never,
    document: doc as never,
    onUpdateReady,
    now: () => time,
  });
  return {
    sw,
    doc,
    update,
    onUpdateReady,
    stop,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

describe("watchServiceWorkerUpdates", () => {
  it("ignora la primera toma de control cuando la página no tenía SW", () => {
    const { sw, onUpdateReady } = setup({ controlled: false });
    sw.fire("controllerchange");
    expect(onUpdateReady).not.toHaveBeenCalled();

    sw.fire("controllerchange");
    expect(onUpdateReady).toHaveBeenCalledTimes(1);
  });

  it("avisa cuando una versión nueva reemplaza al SW que controlaba la página", () => {
    const { sw, onUpdateReady } = setup({ controlled: true });
    sw.fire("controllerchange");
    expect(onUpdateReady).toHaveBeenCalledTimes(1);
  });

  it("vuelve a avisar al volver a primer plano si la actualización sigue pendiente", () => {
    const { sw, doc, onUpdateReady } = setup({ controlled: true });
    sw.fire("controllerchange");
    doc.fire("visibilitychange");
    expect(onUpdateReady).toHaveBeenCalledTimes(2);
  });

  it("revisa si hay versión nueva al volver a primer plano, como mucho cada intervalo", async () => {
    const { doc, sw, update, advance } = setup({ controlled: true });

    doc.fire("visibilitychange");
    expect(sw.getRegistration).not.toHaveBeenCalled();

    advance(UPDATE_CHECK_INTERVAL_MS);
    doc.fire("visibilitychange");
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));

    doc.fire("visibilitychange");
    expect(sw.getRegistration).toHaveBeenCalledTimes(1);
  });

  it("no revisa mientras la app está en segundo plano", () => {
    const { doc, sw, advance } = setup({ controlled: true });
    doc.visibilityState = "hidden";
    advance(UPDATE_CHECK_INTERVAL_MS);
    doc.fire("visibilitychange");
    expect(sw.getRegistration).not.toHaveBeenCalled();
  });

  it("deja de escuchar al limpiar", () => {
    const { sw, doc, stop } = setup({ controlled: true });
    stop();
    expect(sw.handlers.size).toBe(0);
    expect(doc.handlers.size).toBe(0);
  });
});
