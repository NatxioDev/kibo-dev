"use client";

import { motion } from "motion/react";
import { useId, useState, type AnimationEvent } from "react";
import { usePrefersReducedMotion } from "@/components/motion/usePrefersReducedMotion";
import { CALMING_MOODS, MOODS, type EyeConfig, type MouthConfig } from "./moods";
import {
  BODY_INK_HALF,
  BODY_RING,
  CHEEK_LEFT,
  CHEEK_RADIUS,
  CHEEK_RIGHT,
  EYE_LEFT,
  EYE_RIGHT,
  EYE_SWIRL_STROKE,
  MASCOT_EYE_CREAM,
  MASCOT_EYE_INK,
  MASCOT_GOLD,
  MASCOT_CHEEK_ON_GOLD,
  MASCOT_CHEEK_ON_INK,
  MASCOT_INK,
  MOUTH_CLIP_LEFT,
  MOUTH_CLIP_RIGHT,
  MOUTH_STROKE,
} from "./shapes";
import type { MascotMood } from "./types";
import styles from "./KiboMascot.module.css";

/** Debajo de este tamaño la sombra y los extras (z, puntitos) no se leen y se omiten. */
const DETAIL_MIN_SIZE = 33;

type KiboMascotProps = {
  /** Los estados expresivos se reproducen 2 ciclos y vuelven a `idle`. */
  mood?: MascotMood;
  /** Lado de la caja de la "o" en px; saltos, sombra y extras se dibujan por fuera. */
  size?: number;
  shadow?: boolean;
  className?: string;
};

function Eye({ eye, fill, still }: { eye: EyeConfig; fill: string; still: boolean }) {
  const { track } = eye;
  if (eye.swirl) {
    return (
      <path
        d={eye.pose}
        fill="none"
        stroke={fill}
        strokeWidth={EYE_SWIRL_STROKE}
        strokeLinecap="round"
      />
    );
  }
  if (still || !track) return <path d={eye.pose} fill={fill} />;

  return (
    <motion.path
      d={track.values[0]}
      fill={fill}
      animate={{ d: track.values }}
      transition={{
        duration: track.duration,
        times: track.times,
        ease: track.ease,
        repeat: Infinity,
      }}
    />
  );
}

function Mouth({ mouth, clipId }: { mouth: MouthConfig; clipId: string }) {
  const paint = (color: string) =>
    mouth.filled
      ? { fill: color }
      : {
          fill: "none",
          stroke: color,
          strokeWidth: MOUTH_STROKE,
          strokeLinecap: "round" as const,
          strokeLinejoin: "round" as const,
        };

  return (
    <g className={styles.mouth}>
      <clipPath id={`${clipId}-l`}>
        <path d={MOUTH_CLIP_LEFT} />
      </clipPath>
      <clipPath id={`${clipId}-r`}>
        <path d={MOUTH_CLIP_RIGHT} />
      </clipPath>
      <path d={mouth.d} clipPath={`url(#${clipId}-l)`} {...paint(MASCOT_EYE_INK)} />
      <path d={mouth.d} clipPath={`url(#${clipId}-r)`} {...paint(MASCOT_EYE_CREAM)} />
    </g>
  );
}

function Cheeks() {
  return (
    <g className={styles.cheeks}>
      <ellipse {...CHEEK_LEFT} {...CHEEK_RADIUS} fill={MASCOT_CHEEK_ON_GOLD} opacity={0.55} />
      <ellipse {...CHEEK_RIGHT} {...CHEEK_RADIUS} fill={MASCOT_CHEEK_ON_INK} opacity={0.5} />
    </g>
  );
}

/** Confeti de `celebrando`: piezas ya giradas en el path, porque la animación usa `transform`. */
const CONFETTI = [
  { d: "M3 -4L9 -7L13 2L7 5Z", fill: MASCOT_GOLD },
  { d: "M88 -6L94 -4L91 6L85 4Z", fill: MASCOT_EYE_CREAM, stroke: MASCOT_EYE_INK },
  { d: "M17 -9A3 3 0 1 0 23 -9A3 3 0 1 0 17 -9Z", fill: "var(--mascot-extra)" },
  { d: "M101.8 14A3.2 3.2 0 1 0 108.2 14A3.2 3.2 0 1 0 101.8 14Z", fill: MASCOT_GOLD },
  { d: "M70 -14L72 -9L77 -7L72 -5L70 0L68 -5L63 -7L68 -9Z", fill: MASCOT_GOLD },
  { d: "M-6 22L-1 20L1 28L-4 30Z", fill: "var(--mascot-extra)" },
];

function Extras({ mood }: { mood: MascotMood }) {
  if (mood === "durmiendo") {
    return (
      <g fill="var(--mascot-extra)" fontWeight={900} fontSize={13}>
        {[styles.z1, styles.z2, styles.z3].map((zClass) => (
          <text key={zClass} className={`${styles.z} ${zClass}`} x="80" y="20">
            z
          </text>
        ))}
      </g>
    );
  }

  if (mood === "preocupado") {
    return (
      <path
        className={styles.drop}
        d="M90 14C90 14 85.5 20.5 85.5 23.7A4.5 4.5 0 0 0 94.5 23.7C94.5 20.5 90 14 90 14Z"
        fill="#8DB8DE"
      />
    );
  }

  if (mood === "guino") {
    return (
      <g fill={MASCOT_GOLD}>
        <path className={styles.spark} d="M94 6L96.2 12.8L103 15L96.2 17.2L94 24L91.8 17.2L85 15L91.8 12.8Z" />
        <path
          className={`${styles.spark} ${styles.spark2}`}
          d="M106 26L107.1 29.4L110.5 30.5L107.1 31.6L106 35L104.9 31.6L101.5 30.5L104.9 29.4Z"
        />
      </g>
    );
  }

  if (mood === "celebrando") {
    return (
      <g>
        {CONFETTI.map((piece, index) => (
          <path
            key={piece.d}
            className={styles.confetti}
            style={{ animationDelay: `${-index * 0.22}s` }}
            d={piece.d}
            fill={piece.fill}
            stroke={piece.stroke}
            strokeWidth={piece.stroke ? 1 : undefined}
          />
        ))}
      </g>
    );
  }

  if (mood === "pensando") {
    return (
      <g fill="var(--mascot-extra)">
        <circle className={`${styles.dot} ${styles.d1}`} cx="92" cy="18" r="3" />
        <circle className={`${styles.dot} ${styles.d2}`} cx="101" cy="10" r="3.6" />
        <circle className={`${styles.dot} ${styles.d3}`} cx="111" cy="1" r="4.2" />
      </g>
    );
  }

  return null;
}

export function KiboMascot({
  mood = "idle",
  size = 96,
  shadow = true,
  className = "",
}: KiboMascotProps) {
  const reduceMotion = usePrefersReducedMotion();
  const clipId = `kibo-mouth-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [prevMood, setPrevMood] = useState(mood);
  const [calmed, setCalmed] = useState(false);
  if (prevMood !== mood) {
    setPrevMood(mood);
    setCalmed(false);
  }

  const shown = calmed ? "idle" : mood;
  const config = MOODS[shown];
  const detailed = size >= DETAIL_MIN_SIZE;

  function handleBodyAnimationEnd(event: AnimationEvent<SVGGElement>) {
    if (event.target === event.currentTarget && CALMING_MOODS.has(shown)) setCalmed(true);
  }

  return (
    <svg
      key={shown}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden
      data-mood={shown}
      className={`${styles.mascot} shrink-0 ${className}`}
    >
      {shadow && detailed ? (
        <ellipse
          className={styles.shadow}
          cx="50"
          cy="100"
          rx="30"
          ry="3.6"
          fill="var(--mascot-shadow)"
        />
      ) : null}
      <g className={styles.body} onAnimationEnd={handleBodyAnimationEnd}>
        <path d={BODY_RING} fill={MASCOT_GOLD} fillRule="evenodd" />
        <path d={BODY_INK_HALF} fill={MASCOT_INK} />
        {config.cheeks && detailed ? <Cheeks /> : null}
        <g className={styles.eyes}>
          <g transform={`translate(${EYE_LEFT.x} ${EYE_LEFT.y})`}>
            <g className={styles.eyeL}>
              <Eye eye={config.left} fill={MASCOT_EYE_INK} still={reduceMotion} />
            </g>
          </g>
          <g transform={`translate(${EYE_RIGHT.x} ${EYE_RIGHT.y})`}>
            <g className={styles.eyeR}>
              <Eye eye={config.right} fill={MASCOT_EYE_CREAM} still={reduceMotion} />
            </g>
          </g>
          {config.mouth ? <Mouth mouth={config.mouth} clipId={clipId} /> : null}
        </g>
      </g>
      {detailed ? <Extras mood={shown} /> : null}
    </svg>
  );
}
