import {
  EYE_BLINK,
  EYE_HAPPY,
  EYE_HAPPY_SQUEEZE,
  EYE_PILL,
  EYE_SLEEP,
  EYE_SMALL,
  EYE_SQUASH,
  EYE_SWIRL,
  EYE_TALL,
  EYE_WIDE,
  EYE_WORRY,
  MOUTH_GRIN,
  MOUTH_HMM,
  MOUTH_O,
  MOUTH_SMILE,
  MOUTH_SMIRK,
  MOUTH_SNORE,
  MOUTH_WOBBLE,
  MOUTH_ZIGZAG,
} from "./shapes";
import type { MascotMood } from "./types";

type CubicBezier = [number, number, number, number];
type Ease = "linear" | CubicBezier;

const IN_OUT: CubicBezier = [0.45, 0, 0.55, 1];
const OUT: CubicBezier = [0.2, 0.8, 0.2, 1];
const IN: CubicBezier = [0.55, 0, 0.75, 0.2];
const BACK: CubicBezier = [0.34, 1.56, 0.64, 1];

/** `[tiempo 0–1, forma, easing hasta el siguiente cuadro]`, igual que las keyframes de la demo. */
type Frame = readonly [time: number, d: string, ease?: Ease];

export type EyeTrack = {
  values: string[];
  times: number[];
  ease: Ease[];
  duration: number;
};

export type EyeConfig = {
  /** Forma quieta del estado: es la que se ve con reduced motion. */
  pose: string;
  track?: EyeTrack;
  /** `pose` es un trazo (espiral) en vez de una forma rellena. */
  swirl?: boolean;
};

export type MouthConfig = {
  d: string;
  /** Forma rellena en vez de trazo (sonrisa abierta). */
  filled?: boolean;
};

export type MoodConfig = {
  left: EyeConfig;
  right: EyeConfig;
  /** `idle` no lleva boca: es la cara del ícono y del logo. */
  mouth?: MouthConfig;
  cheeks?: boolean;
};

function track(duration: number, frames: Frame[]): EyeTrack {
  return {
    duration,
    values: frames.map(([, d]) => d),
    times: frames.map(([time]) => time),
    ease: frames.slice(0, -1).map(([, , ease]) => ease ?? "linear"),
  };
}

function bothEyes(eye: EyeConfig, extra: Omit<MoodConfig, "left" | "right"> = {}): MoodConfig {
  return { left: eye, right: eye, ...extra };
}

const IDLE_BLINK = track(6, [
  [0, EYE_PILL],
  [0.16, EYE_PILL, IN],
  [0.175, EYE_BLINK, OUT],
  [0.195, EYE_PILL],
  [0.6, EYE_PILL, IN],
  [0.613, EYE_BLINK, OUT],
  [0.628, EYE_PILL],
  [0.64, EYE_PILL, IN],
  [0.653, EYE_BLINK, OUT],
  [0.668, EYE_PILL],
  [1, EYE_PILL],
]);

const FELIZ_EYE = track(3, [
  [0, EYE_PILL],
  [0.08, EYE_PILL, IN],
  [0.12, EYE_SQUASH, BACK],
  [0.18, EYE_HAPPY],
  [0.44, EYE_HAPPY, OUT],
  [0.49, EYE_HAPPY_SQUEEZE, BACK],
  [0.56, EYE_HAPPY],
  [0.8, EYE_HAPPY, OUT],
  [0.85, EYE_HAPPY_SQUEEZE, BACK],
  [0.9, EYE_HAPPY, IN_OUT],
  [0.97, EYE_PILL],
  [1, EYE_PILL],
]);

const PENSANDO_EYE = track(4, [
  [0, EYE_SMALL],
  [0.44, EYE_SMALL, IN],
  [0.455, EYE_BLINK, OUT],
  [0.475, EYE_SMALL],
  [1, EYE_SMALL],
]);

const SORPRENDIDO_EYE = track(3, [
  [0, EYE_PILL],
  [0.12, EYE_PILL, OUT],
  [0.18, EYE_SQUASH, OUT],
  [0.25, EYE_TALL, IN_OUT],
  [0.33, EYE_WIDE],
  [0.6, EYE_WIDE, IN],
  [0.615, EYE_BLINK, OUT],
  [0.635, EYE_WIDE],
  [0.76, EYE_WIDE, IN_OUT],
  [0.88, EYE_PILL],
  [1, EYE_PILL],
]);

const PREOCUPADO_EYE = track(3, [
  [0, EYE_PILL],
  [0.1, EYE_PILL, OUT],
  [0.2, EYE_WORRY],
  [0.74, EYE_WORRY, IN],
  [0.755, EYE_BLINK, OUT],
  [0.775, EYE_WORRY],
  [0.86, EYE_WORRY, IN_OUT],
  [0.96, EYE_PILL],
  [1, EYE_PILL],
]);

const GUINO_EYE = track(3, [
  [0, EYE_PILL],
  [0.14, EYE_PILL, IN],
  [0.18, EYE_BLINK, BACK],
  [0.24, EYE_HAPPY],
  [0.7, EYE_HAPPY, IN_OUT],
  [0.8, EYE_PILL],
  [1, EYE_PILL],
]);

export const MOODS: Record<MascotMood, MoodConfig> = {
  idle: bothEyes({ pose: EYE_PILL, track: IDLE_BLINK }),
  feliz: bothEyes({ pose: EYE_HAPPY, track: FELIZ_EYE }, { mouth: { d: MOUTH_SMILE }, cheeks: true }),
  sorprendido: bothEyes({ pose: EYE_WIDE, track: SORPRENDIDO_EYE }, { mouth: { d: MOUTH_O } }),
  preocupado: bothEyes({ pose: EYE_WORRY, track: PREOCUPADO_EYE }, { mouth: { d: MOUTH_WOBBLE } }),
  durmiendo: bothEyes({ pose: EYE_SLEEP }, { mouth: { d: MOUTH_SNORE, filled: true } }),
  guino: {
    left: { pose: EYE_PILL },
    right: { pose: EYE_HAPPY, track: GUINO_EYE },
    mouth: { d: MOUTH_SMIRK },
  },
  pensando: bothEyes({ pose: EYE_SMALL, track: PENSANDO_EYE }, { mouth: { d: MOUTH_HMM } }),
  mareado: bothEyes({ pose: EYE_SWIRL, swirl: true }, { mouth: { d: MOUTH_ZIGZAG } }),
  celebrando: bothEyes(
    { pose: EYE_HAPPY, track: FELIZ_EYE },
    { mouth: { d: MOUTH_GRIN, filled: true }, cheeks: true },
  ),
};

/** Estados que reproducen 2 ciclos y vuelven a `idle`; el resto queda en loop. */
export const CALMING_MOODS: ReadonlySet<MascotMood> = new Set([
  "feliz",
  "sorprendido",
  "preocupado",
  "guino",
  "mareado",
  "celebrando",
]);
