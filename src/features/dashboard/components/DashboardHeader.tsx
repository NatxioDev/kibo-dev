import { KiboMascot } from "@/components/mascot/KiboMascot";
import type { MascotMood } from "@/components/mascot/types";

type DashboardHeaderProps = {
  displayName?: string | null;
  /** `null` cuando el estado vacío o de error ya muestra su propia mascota. */
  mood?: MascotMood | null;
};

export function DashboardHeader({ displayName, mood }: DashboardHeaderProps) {
  const firstName = displayName?.trim().split(/\s+/)[0];

  return (
    <div className="flex items-center gap-3">
      {mood ? <KiboMascot mood={mood} size={44} className="shrink-0" /> : null}
      <h1 className="font-display text-3xl leading-none font-extrabold tracking-[-0.04em] text-foreground">
        {firstName ? `Hola, ${firstName}` : "Hola"}
      </h1>
    </div>
  );
}
