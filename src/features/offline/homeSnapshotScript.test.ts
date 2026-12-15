import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { config } from "@/proxy";
import { OFFLINE_SNAPSHOT_VERSION } from "./offlineSnapshot";

function publicFile(name: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../../../public/${name}`, import.meta.url)),
    "utf8",
  );
}

function constant(source: string, name: string): string | undefined {
  return source.match(new RegExp(`var ${name} = ([^;]+);`))?.[1];
}

const script = publicFile("home-snapshot.js");
const offlinePage = publicFile("offline.html");

describe("home-snapshot.js", () => {
  it("lee la misma copia que offline.html", () => {
    for (const name of ["DB_NAME", "STORE", "KEY"]) {
      expect(constant(script, name)).toBeDefined();
      expect(constant(script, name)).toBe(constant(offlinePage, name));
    }
    expect(constant(script, "SNAPSHOT_VERSION")).toBe(String(OFFLINE_SNAPSHOT_VERSION));
  });

  it("no inserta HTML con los textos guardados", () => {
    expect(script).not.toContain("innerHTML");
  });

  it("la cargan la pantalla de arranque y el skeleton del inicio", () => {
    expect(publicFile("launch.html")).toContain('src="/home-snapshot.js"');
    const loading = readFileSync(
      fileURLToPath(new URL("../../app/loading.tsx", import.meta.url)),
      "utf8",
    );
    expect(loading).toContain('src="/home-snapshot.js"');
  });

  it("el proxy no la intercepta (la precachea el service worker)", () => {
    expect(config.matcher.join(" ")).toContain("home-snapshot.js");
  });
});
