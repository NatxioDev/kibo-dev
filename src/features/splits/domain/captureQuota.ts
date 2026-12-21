import { z } from "zod";

/** Límite semanal de fotos del usuario, tal como lo devuelve la base. */
export type CaptureQuota = {
  weeklyLimit: number;
  used: number;
  remaining: number;
  /** Lunes 00:00 de Bolivia de la semana que viene, en ISO. */
  resetsAt: string;
};

const quotaSchema = z.object({
  weekly_limit: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
  resets_at: z.string(),
});

export function parseCaptureQuota(raw: unknown): CaptureQuota | null {
  const parsed = quotaSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    weeklyLimit: parsed.data.weekly_limit,
    used: parsed.data.used,
    remaining: parsed.data.remaining,
    resetsAt: parsed.data.resets_at,
  };
}

/** "Te quedan 18 de 20 esta semana". */
export function quotaLabel(quota: CaptureQuota): string {
  if (quota.weeklyLimit === 0) return "Todavía no está disponible para tu cuenta.";
  if (quota.remaining === 0) return `Ya usaste tus ${quota.weeklyLimit} fotos de esta semana.`;
  return `Te quedan ${quota.remaining} de ${quota.weeklyLimit} esta semana`;
}
