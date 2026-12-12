"use client";

import { useEffect } from "react";
import Clarity from "@microsoft/clarity";

/**
 * Inicia Microsoft Clarity (grabaciones y heatmaps). Solo corre en builds de
 * producción y si NEXT_PUBLIC_CLARITY_ID está definida, así que en local y en
 * los previews de Vercel (si la variable es solo de Production) no graba nada.
 */
export function ClarityInit() {
  useEffect(() => {
    const projectId = process.env.NEXT_PUBLIC_CLARITY_ID;
    if (process.env.NODE_ENV !== "production" || !projectId) return;
    Clarity.init(projectId);
  }, []);

  return null;
}
