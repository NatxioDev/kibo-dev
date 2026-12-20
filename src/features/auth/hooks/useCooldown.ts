"use client";

import { useEffect, useState } from "react";

/** Segundos que faltan para poder volver a pedir un mail. */
export function useCooldown() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  return { seconds, start: (value = 60) => setSeconds(value) };
}
