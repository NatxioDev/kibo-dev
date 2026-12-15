/**
 * Genera las pantallas de arranque de iOS en `public/pwa/splash/`: el fondo del tema con la cara de
 * Kibo al centro. Requiere `rsvg-convert` (brew install librsvg). Uso: `bun run brand:splash`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BODY_INK_HALF,
  BODY_RING,
  EYE_LEFT,
  EYE_PILL,
  EYE_RIGHT,
  MASCOT_EYE_CREAM,
  MASCOT_EYE_INK,
  MASCOT_GOLD,
} from "../src/components/mascot/shapes";
import {
  SPLASH_DEVICES,
  SPLASH_THEMES,
  type SplashTheme,
  splashFileName,
} from "../src/features/pwa/splashScreens";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SPLASH_DIR = join(ROOT, "public/pwa/splash");

/** Ancho de la cara respecto del lado corto de la pantalla. */
const FACE_SCALE = 0.3;

function splashSvg(width: number, height: number, theme: SplashTheme) {
  const { background, ink } = SPLASH_THEMES[theme];
  const size = Math.round(Math.min(width, height) * FACE_SCALE);
  const x = (width - size) / 2;
  const y = (height - size) / 2;
  const face = [
    `<path d="${BODY_RING}" fill="${MASCOT_GOLD}" fill-rule="evenodd"/>`,
    `<path d="${BODY_INK_HALF}" fill="${ink}"/>`,
    `<path transform="translate(${EYE_LEFT.x} ${EYE_LEFT.y})" d="${EYE_PILL}" fill="${MASCOT_EYE_INK}"/>`,
    `<path transform="translate(${EYE_RIGHT.x} ${EYE_RIGHT.y})" d="${EYE_PILL}" fill="${MASCOT_EYE_CREAM}"/>`,
  ].join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${background}"/><g transform="translate(${x} ${y}) scale(${size / 100})">${face}</g></svg>`;
}

try {
  execFileSync("rsvg-convert", ["--version"], { stdio: "ignore" });
} catch {
  console.error("Falta rsvg-convert. Instálalo con: brew install librsvg");
  process.exit(1);
}

mkdirSync(SPLASH_DIR, { recursive: true });
for (const file of readdirSync(SPLASH_DIR)) {
  if (file.endsWith(".png")) unlinkSync(join(SPLASH_DIR, file));
}

for (const device of SPLASH_DEVICES) {
  const width = device.width * device.ratio;
  const height = device.height * device.ratio;
  for (const theme of Object.keys(SPLASH_THEMES) as SplashTheme[]) {
    const png = execFileSync("rsvg-convert", ["-f", "png"], {
      input: splashSvg(width, height, theme),
      maxBuffer: 64 * 1024 * 1024,
    });
    const name = splashFileName(device, theme);
    writeFileSync(join(SPLASH_DIR, name), png);
    console.log(name);
  }
}
