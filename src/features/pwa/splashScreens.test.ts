import { describe, expect, it } from "vitest";
import {
  SPLASH_DEVICES,
  splashFileName,
  splashMedia,
  splashStartupImages,
} from "@/features/pwa/splashScreens";

describe("splashScreens", () => {
  it("nombra el archivo con el tamaño en píxeles reales", () => {
    expect(splashFileName({ width: 393, height: 852, ratio: 3 }, "dark")).toBe(
      "splash-v1-1179x2556-dark.png",
    );
  });

  it("arma la media query que iOS compara con el dispositivo", () => {
    expect(splashMedia({ width: 375, height: 667, ratio: 2 }, "light")).toBe(
      "screen and (device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait) and (prefers-color-scheme: light)",
    );
  });

  it("genera una imagen clara y una oscura por dispositivo, sin repetir archivos", () => {
    const images = splashStartupImages();
    expect(images).toHaveLength(SPLASH_DEVICES.length * 2);
    expect(new Set(images.map((image) => image.url)).size).toBe(images.length);
  });
});
