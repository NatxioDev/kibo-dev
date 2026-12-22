/**
 * Detecta los navegadores que traen las apps (Instagram, Facebook, TikTok…).
 * Son WebViews embebidas: Google bloquea ahí el login con OAuth
 * (error 403 disallowed_useragent) y las passkeys tampoco funcionan, así que
 * el login le pide a la persona abrir Kibo en Safari o Chrome.
 */
export type InAppBrowserApp =
  | "instagram"
  | "threads"
  | "facebook"
  | "messenger"
  | "tiktok"
  | "linkedin"
  | "snapchat"
  | "line"
  | "other";

export type InAppBrowserOs = "ios" | "android" | "other";

export type InAppBrowser = {
  app: InAppBrowserApp;
  os: InAppBrowserOs;
};

// El orden importa: Instagram y Messenger también pueden traer tokens de Facebook.
const APP_PATTERNS: ReadonlyArray<[InAppBrowserApp, RegExp]> = [
  ["instagram", /Instagram/i],
  ["threads", /Barcelona/],
  ["messenger", /MessengerForiOS|MessengerLite|FB_IAB\/(?:Orca|MESSENGER)/i],
  ["facebook", /FBAN|FBAV|FB_IAB|FBIOS|\[FB/i],
  ["tiktok", /musical_ly|Bytedance|TikTok/i],
  ["linkedin", /LinkedInApp/i],
  ["snapchat", /Snapchat/i],
  ["line", /\bLine\//i],
  ["other", /Twitter|WhatsApp|Pinterest/i],
  // WebView genérica de Android: el token "; wv)" solo aparece en WebViews.
  ["other", /;\s?wv\)/],
];

function detectOs(userAgent: string): InAppBrowserOs {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "other";
}

export function detectInAppBrowser(
  userAgent: string | null | undefined,
): InAppBrowser | null {
  if (!userAgent) return null;
  const match = APP_PATTERNS.find(([, pattern]) => pattern.test(userAgent));
  if (!match) return null;
  return { app: match[0], os: detectOs(userAgent) };
}

const APP_NAMES: Record<InAppBrowserApp, string | null> = {
  instagram: "Instagram",
  threads: "Threads",
  facebook: "Facebook",
  messenger: "Messenger",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  snapchat: "Snapchat",
  line: "LINE",
  other: null,
};

/** Nombre visible de la app, o null si no la reconocemos. */
export function inAppBrowserName(app: InAppBrowserApp): string | null {
  return APP_NAMES[app];
}

/** Parámetros que agregan las apps y no sirven fuera de ellas. */
const TRACKING_PARAMS = ["fbclid", "igshid", "igsh", "ttclid"];

/** La misma página sin los parámetros de rastreo de las apps. */
export function cleanShareUrl(href: string): string {
  const url = new URL(href);
  for (const param of TRACKING_PARAMS) url.searchParams.delete(param);
  return url.toString();
}

/**
 * Enlace `intent://` que abre la URL en Chrome desde una WebView de Android.
 * Si Chrome no está, Android carga `browser_fallback_url`.
 */
export function androidChromeIntentUrl(href: string): string {
  const url = new URL(href);
  const scheme = url.protocol.replace(":", "");
  return (
    `intent://${url.host}${url.pathname}${url.search}` +
    `#Intent;scheme=${scheme};package=com.android.chrome;` +
    `S.browser_fallback_url=${encodeURIComponent(url.toString())};end`
  );
}
