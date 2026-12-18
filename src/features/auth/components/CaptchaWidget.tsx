"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Cloudflare Turnstile para registro, inicio con contraseña y recuperación.
 * Si `NEXT_PUBLIC_TURNSTILE_SITE_KEY` no está definida no se muestra nada y
 * las llamadas van sin token. Supabase solo exige el token cuando su captcha
 * está activado (Authentication > Attack Protection), así que la clave tiene
 * que llegar a prod antes de prenderlo allá.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const captchaEnabled = SITE_KEY.length > 0;

type TurnstileOptions = {
  sitekey: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
  theme?: "auto" | "light" | "dark";
  language?: string;
  size?: "normal" | "flexible" | "compact";
};

type TurnstileApi = {
  render: (element: HTMLElement, options: TurnstileOptions) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile"));
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

function TurnstileBox({ onToken }: { onToken: (token: string | null) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let widgetId: string | null = null;
    let cancelled = false;

    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        widgetId = turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          callback: (token) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": () => onTokenRef.current(null),
          theme: "auto",
          language: "es",
          size: "flexible",
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, []);

  return (
    <div className="flex flex-col gap-1">
      <div ref={containerRef} className="min-h-[65px] w-full" />
      {failed ? (
        <p className="px-1 text-sm text-expense" role="alert">
          No pudimos cargar la verificación. Revisa tu conexión y recarga la página.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Token de captcha listo para enviar. Cada token sirve una sola vez: después de
 * cada intento llama a `reset` para pedir uno nuevo.
 */
export function useCaptcha() {
  const [token, setToken] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);

  const reset = useCallback(() => {
    if (!captchaEnabled) return;
    setToken(null);
    setGeneration((value) => value + 1);
  }, []);

  const widget = captchaEnabled ? (
    <TurnstileBox key={generation} onToken={setToken} />
  ) : null;

  return {
    widget,
    token: token ?? undefined,
    ready: !captchaEnabled || token !== null,
    reset,
  };
}
