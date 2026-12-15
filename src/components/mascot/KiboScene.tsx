import { KiboMascot } from "./KiboMascot";
import { MASCOT_EYE_CREAM, MASCOT_EYE_INK } from "./shapes";
import styles from "./KiboScene.module.css";

export type KiboSceneName = "te-kibearon" | "cuentas-claras";

type KiboSceneProps = {
  /**
   * `te-kibearon`: Kibo guiña con un ticket en la mano (te pasaron un cobro).
   * `cuentas-claras`: Kibo festeja con confeti (ya no se deben nada).
   */
  scene: KiboSceneName;
  size?: number;
  className?: string;
};

/** Ticket de cobro con borde dentado, en una caja de 40×46. */
function Ticket({ size }: { size: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-2 -2 44 50"
      width={size}
      height={size * (50 / 44)}
      aria-hidden
      className={styles.ticket}
    >
      <path
        d="M0 0H40V44L35 40L30 44L25 40L20 44L15 40L10 44L5 40L0 44Z"
        fill={MASCOT_EYE_CREAM}
        stroke={MASCOT_EYE_INK}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <path
        d="M8 11H32M8 19H25M8 27H29"
        stroke={MASCOT_EYE_INK}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.35}
      />
    </svg>
  );
}

export function KiboScene({ scene, size = 64, className = "" }: KiboSceneProps) {
  if (scene === "cuentas-claras") {
    return <KiboMascot mood="celebrando" size={size} className={className} />;
  }

  return (
    <span
      aria-hidden
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <KiboMascot mood="guino" size={size} />
      <span className={styles.ticketSlot} style={{ right: -size * 0.16, bottom: size * 0.02 }}>
        <Ticket size={size * 0.42} />
      </span>
    </span>
  );
}
