export const MASCOT_GOLD = "#e0a93b";
export const MASCOT_EYE_INK = "#14120d";
export const MASCOT_EYE_CREAM = "#FBF1DA";
export const MASCOT_INK = "var(--mascot-ink)";
/** Cachetes: un tono más tostado sobre el dorado y dorado translúcido sobre la tinta. */
export const MASCOT_CHEEK_ON_GOLD = "#c97a22";
export const MASCOT_CHEEK_ON_INK = "#e0a93b";

export const BODY_RING =
  "M4 50A46 46 0 1 0 96 50A46 46 0 1 0 4 50ZM50 8A42 42 0 0 1 50 92Z";
export const BODY_INK_HALF = "M50 8A42 42 0 0 1 50 92Z";

export const FACE_GOLD_HALF = "M50 6A44 44 0 0 0 50 94Z";
export const FACE_INK_HALF = "M50 6A44 44 0 0 1 50 94Z";

export const EYE_LEFT = { x: 29.5, y: 46 } as const;
export const EYE_RIGHT = { x: 70.5, y: 46 } as const;

export const EYE_PILL =
  "M-8 0C-8 -8.35 -5.76 -11.6 0 -11.6C5.76 -11.6 8 -8.35 8 0C8 8.35 5.76 11.6 0 11.6C-5.76 11.6 -8 8.35 -8 0Z";
export const EYE_BLINK =
  "M-9.4 0C-9.4 -1.02 -5.64 -1.7 0 -1.7C5.64 -1.7 9.4 -1.02 9.4 0C9.4 1.02 5.64 1.7 0 1.7C-5.64 1.7 -9.4 1.02 -9.4 0Z";
export const EYE_SQUASH =
  "M-10 0C-10 -2.82 -6.4 -4.4 0 -4.4C6.4 -4.4 10 -2.82 10 0C10 2.82 6.4 4.4 0 4.4C-6.4 4.4 -10 2.82 -10 0Z";
export const EYE_SMALL =
  "M-7 0C-7 -7.14 -4.9 -10.2 0 -10.2C4.9 -10.2 7 -7.14 7 0C7 7.14 4.9 10.2 0 10.2C-4.9 10.2 -7 7.14 -7 0Z";
export const EYE_SLEEP =
  "M-9.6 3.2C-9.6 2.06 -5.76 1.3 0 1.3C5.76 1.3 9.6 2.06 9.6 3.2C9.6 4.34 5.76 5.1 0 5.1C-5.76 5.1 -9.6 4.34 -9.6 3.2Z";
export const EYE_TALL =
  "M-9 0C-9 -11.29 -6.12 -16.6 0 -16.6C6.12 -16.6 9 -11.29 9 0C9 11.29 6.12 16.6 0 16.6C-6.12 16.6 -9 11.29 -9 0Z";
export const EYE_WIDE =
  "M-10.2 0C-10.2 -10.2 -6.94 -15 0 -15C6.94 -15 10.2 -10.2 10.2 0C10.2 10.2 6.94 15 0 15C-6.94 15 -10.2 10.2 -10.2 0Z";
export const EYE_WORRY =
  "M-9.2 -2C-9.2 -2.77 -5.89 -3.2 0 -3.2C5.89 -3.2 9.2 -2.77 9.2 -2C9.2 6.06 5.89 10.6 0 10.6C-5.89 10.6 -9.2 6.06 -9.2 -2Z";
/** Espiral de semicírculos centrada en el ojo; se dibuja con trazo, no con relleno. */
export const EYE_SWIRL =
  "M0 -1.1A2.2 2.2 0 0 1 4.4 -1.1A4.4 4.4 0 0 1 -4.4 -1.1A6.6 6.6 0 0 1 8.8 -1.1A8.8 8.8 0 0 1 -8.8 -1.1";
export const EYE_SWIRL_STROKE = 2.4;
export const EYE_HAPPY_SQUEEZE =
  "M-11.6 4C-11.6 -3.2 -6.96 -8 0 -8C6.96 -8 11.6 -3.2 11.6 4C11.6 0.16 6.96 -2.4 0 -2.4C-6.96 -2.4 -11.6 0.16 -11.6 4Z";
export const EYE_HAPPY =
  "M-10.4 5.2C-10.4 -4.64 -6.24 -11.2 0 -11.2C6.24 -11.2 10.4 -4.64 10.4 5.2C10.4 0.04 6.24 -3.4 0 -3.4C-6.24 -3.4 -10.4 0.04 -10.4 5.2Z";

/** Cachetes, debajo de cada ojo. */
export const CHEEK_LEFT = { cx: 21, cy: 60 } as const;
export const CHEEK_RIGHT = { cx: 79, cy: 60 } as const;
export const CHEEK_RADIUS = { rx: 6.5, ry: 3.6 } as const;

/**
 * Bocas en coordenadas de la caja 100×100. Cruzan el corte del cuerpo: se dibujan dos veces,
 * recortadas a cada mitad (tinta sobre el dorado, crema sobre la tinta), igual que los ojos.
 */
export const MOUTH_CLIP_LEFT = "M-20 -20H50V120H-20Z";
export const MOUTH_CLIP_RIGHT = "M50 -20H120V120H50Z";
export const MOUTH_STROKE = 4;
export const MOUTH_SMILE = "M39 64Q50 77 61 64";
/** Sonrisa abierta, rellena. */
export const MOUTH_GRIN = "M38 63Q50 82 62 63Z";
export const MOUTH_SMIRK = "M41 66Q52 75 61 64";
export const MOUTH_O = "M45.8 70A4.2 5.4 0 1 0 54.2 70A4.2 5.4 0 1 0 45.8 70Z";
export const MOUTH_SNORE = "M47.4 69.5A2.6 2.1 0 1 0 52.6 69.5A2.6 2.1 0 1 0 47.4 69.5Z";
export const MOUTH_WOBBLE = "M39 72Q44.5 67 50 71.5Q55.5 76 61 70";
export const MOUTH_HMM = "M46 71L57 68.5";
export const MOUTH_ZIGZAG = "M38 70L42 67L46 71L50 67L54 71L58 67L62 70";
