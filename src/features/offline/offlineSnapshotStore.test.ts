import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  OFFLINE_DB_NAME,
  OFFLINE_DB_VERSION,
  OFFLINE_MERCHANTS_KEY,
  OFFLINE_OUTBOX_STORE,
  OFFLINE_SNAPSHOT_KEY,
  OFFLINE_SNAPSHOT_STORE,
} from "./offlineDb";
import { OUTBOX_SYNC_TAG } from "./outbox";
import { MERCHANT_CACHE_VERSION } from "@/features/merchants/domain/merchantCache";

const offlinePage = readFileSync(
  fileURLToPath(new URL("../../../public/offline.html", import.meta.url)),
  "utf8",
);

describe("offline.html", () => {
  it("lee la copia del inicio de la misma base que guarda la app", () => {
    expect(offlinePage).toContain(`var DB_NAME = "${OFFLINE_DB_NAME}";`);
    expect(offlinePage).toContain(`var DB_VERSION = ${OFFLINE_DB_VERSION};`);
    expect(offlinePage).toContain(`var STORE = "${OFFLINE_SNAPSHOT_STORE}";`);
    expect(offlinePage).toContain(`var KEY = "${OFFLINE_SNAPSHOT_KEY}";`);
  });

  it("deja los movimientos en la misma cola que sube la app", () => {
    expect(offlinePage).toContain(`var OUTBOX = "${OFFLINE_OUTBOX_STORE}";`);
    expect(offlinePage).toContain(`var SYNC_TAG = "${OUTBOX_SYNC_TAG}";`);
    expect(offlinePage).toContain(`createObjectStore(OUTBOX, { keyPath: "id" })`);
  });

  it("lee los comercios que guarda la app, con la misma clave y versión", () => {
    expect(offlinePage).toContain(`var MERCHANTS_KEY = "${OFFLINE_MERCHANTS_KEY}";`);
    expect(offlinePage).toContain(`cache.version === ${MERCHANT_CACHE_VERSION}`);
    expect(offlinePage).toContain("cache.userId === snapshot.userId");
  });

  it("no inserta HTML con los textos guardados", () => {
    expect(offlinePage).not.toContain("innerHTML");
  });
});
