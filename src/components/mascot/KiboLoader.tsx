import {
  BODY_INK_HALF,
  BODY_RING,
  EYE_LEFT,
  EYE_PILL,
  EYE_RIGHT,
  FACE_GOLD_HALF,
  FACE_INK_HALF,
  MASCOT_EYE_CREAM,
  MASCOT_EYE_INK,
  MASCOT_GOLD,
  MASCOT_INK,
} from "./shapes";
import styles from "./KiboLoader.module.css";

type KiboLoaderProps = {
  variant?: "screen" | "compact";
  size?: number;
  /** `null` lo vuelve decorativo, para cuando el contenedor ya anuncia la espera. */
  label?: string | null;
  className?: string;
};

function Eyes() {
  return (
    <g className={styles.eyes}>
      <path transform={`translate(${EYE_LEFT.x} ${EYE_LEFT.y})`} d={EYE_PILL} fill={MASCOT_EYE_INK} />
      <path transform={`translate(${EYE_RIGHT.x} ${EYE_RIGHT.y})`} d={EYE_PILL} fill={MASCOT_EYE_CREAM} />
    </g>
  );
}

function ScreenArt() {
  return (
    <g className={styles.breathe}>
      <g className={styles.spin}>
        <path d={BODY_RING} fill={MASCOT_GOLD} fillRule="evenodd" />
        <path d={BODY_INK_HALF} fill={MASCOT_INK} />
        <Eyes />
      </g>
    </g>
  );
}

function CompactArt() {
  return (
    <>
      <circle cx="50" cy="50" r="44" fill="none" stroke={MASCOT_GOLD} strokeOpacity={0.25} strokeWidth="7" />
      <g className={styles.arc}>
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke={MASCOT_GOLD}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray="90 400"
        />
      </g>
      <g transform="translate(50 50) scale(0.84) translate(-50 -50)">
        <path d={FACE_GOLD_HALF} fill={MASCOT_GOLD} />
        <path d={FACE_INK_HALF} fill={MASCOT_INK} />
        <Eyes />
      </g>
    </>
  );
}

/**
 * Below this size the mascot's face can't be read (it turns into a spinning
 * smudge inside buttons), so the loader is drawn as a plain gold arc.
 */
const FACE_MIN_SIZE = 32;

function ArcOnlyArt() {
  return (
    <>
      <circle cx="50" cy="50" r="40" fill="none" stroke={MASCOT_GOLD} strokeOpacity={0.25} strokeWidth="12" />
      <g className={styles.arc}>
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke={MASCOT_GOLD}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="80 400"
        />
      </g>
    </>
  );
}

export function KiboLoader({
  variant = "compact",
  size = 20,
  label = "Cargando…",
  className = "",
}: KiboLoaderProps) {
  const decorative = label === null;
  const showFace = size >= FACE_MIN_SIZE;
  const art = !showFace ? "arc" : variant;

  return (
    <span
      role={decorative ? undefined : "status"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={`inline-flex shrink-0 ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={art === "screen" ? "2 2 96 96" : "0 0 100 100"}
        width={size}
        height={size}
        aria-hidden
        className={`${styles.loader} ${styles[art === "arc" ? "arc-only" : art]}`}
      >
        {art === "screen" ? <ScreenArt /> : art === "compact" ? <CompactArt /> : <ArcOnlyArt />}
      </svg>
    </span>
  );
}
