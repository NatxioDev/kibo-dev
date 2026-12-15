/**
 * Pantallas de arranque de iOS (`apple-touch-startup-image`). Safari no usa el manifest para el
 * splash: sin una imagen del tamaño exacto del dispositivo muestra una pantalla en blanco al abrir
 * la app instalada. Los PNG se generan con `bun run brand:splash` y viven en `public/pwa/splash/`,
 * que el Service Worker no precachea (solo los pide iOS al instalar).
 */
export const SPLASH_VERSION = "v1";

export const SPLASH_THEMES = {
  light: { background: "#f3ecd9", ink: "#14120d" },
  dark: { background: "#14120d", ink: "#2b2619" },
} as const;

export type SplashTheme = keyof typeof SPLASH_THEMES;

/** Tamaños en puntos CSS (vertical) y densidad de cada pantalla de iPhone y iPad actual. */
export const SPLASH_DEVICES = [
  { width: 440, height: 956, ratio: 3 }, // iPhone 16 Pro Max, 17 Pro Max
  { width: 430, height: 932, ratio: 3 }, // iPhone 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  { width: 428, height: 926, ratio: 3 }, // iPhone 12/13 Pro Max, 14 Plus
  { width: 420, height: 912, ratio: 3 }, // iPhone Air
  { width: 414, height: 896, ratio: 3 }, // iPhone XS Max, 11 Pro Max
  { width: 414, height: 896, ratio: 2 }, // iPhone XR, 11
  { width: 414, height: 736, ratio: 3 }, // iPhone 8 Plus
  { width: 402, height: 874, ratio: 3 }, // iPhone 16 Pro, 17, 17 Pro
  { width: 393, height: 852, ratio: 3 }, // iPhone 14 Pro, 15, 15 Pro, 16
  { width: 390, height: 844, ratio: 3 }, // iPhone 12, 13, 14, 16e
  { width: 375, height: 812, ratio: 3 }, // iPhone X, XS, 11 Pro, 12/13 mini
  { width: 375, height: 667, ratio: 2 }, // iPhone 8, SE (2.ª y 3.ª gen.)
  { width: 1032, height: 1376, ratio: 2 }, // iPad Pro 13" (M4)
  { width: 1024, height: 1366, ratio: 2 }, // iPad Pro 12.9"
  { width: 834, height: 1210, ratio: 2 }, // iPad Pro 11" (M4)
  { width: 834, height: 1194, ratio: 2 }, // iPad Pro 11"
  { width: 820, height: 1180, ratio: 2 }, // iPad Air, iPad 10.ª gen.
  { width: 810, height: 1080, ratio: 2 }, // iPad 9.ª gen.
  { width: 744, height: 1133, ratio: 2 }, // iPad mini 6.ª gen.
] as const;

export type SplashDevice = (typeof SPLASH_DEVICES)[number];

export function splashFileName(device: SplashDevice, theme: SplashTheme) {
  return `splash-${SPLASH_VERSION}-${device.width * device.ratio}x${device.height * device.ratio}-${theme}.png`;
}

export function splashMedia(device: SplashDevice, theme: SplashTheme) {
  return [
    "screen",
    `(device-width: ${device.width}px)`,
    `(device-height: ${device.height}px)`,
    `(-webkit-device-pixel-ratio: ${device.ratio})`,
    "(orientation: portrait)",
    `(prefers-color-scheme: ${theme})`,
  ].join(" and ");
}

/** Entradas para `metadata.appleWebApp.startupImage`. */
export function splashStartupImages() {
  return SPLASH_DEVICES.flatMap((device) =>
    (Object.keys(SPLASH_THEMES) as SplashTheme[]).map((theme) => ({
      url: `/pwa/splash/${splashFileName(device, theme)}`,
      media: splashMedia(device, theme),
    })),
  );
}
