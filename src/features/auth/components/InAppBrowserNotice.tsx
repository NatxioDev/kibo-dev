"use client";

import { useState, useSyncExternalStore } from "react";
import { Pressable } from "@/components/motion/Pressable";
import { Button, buttonClassName } from "@/components/ui/Button";
import {
  androidChromeIntentUrl,
  cleanShareUrl,
  inAppBrowserName,
  type InAppBrowser,
} from "@/features/auth/domain/inAppBrowser";

const noopSubscribe = () => () => {};
const getHref = () => cleanShareUrl(window.location.href);
const getServerHref = () => null;

function ExternalIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5 shrink-0"
      aria-hidden
    >
      <path d="M14 4h6v6" />
      <path d="M20 4l-9 9" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </svg>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Algunas WebViews no exponen la API del portapapeles.
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}

/**
 * Reemplaza a Google y a las passkeys dentro del navegador de Instagram y
 * apps parecidas, donde no funcionan, y ayuda a abrir Kibo en el navegador.
 */
export function InAppBrowserNotice({ browser }: { browser: InAppBrowser }) {
  const href = useSyncExternalStore(noopSubscribe, getHref, getServerHref);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const appName = inAppBrowserName(browser.app);
  const target =
    browser.os === "ios" ? "Safari" : browser.os === "android" ? "Chrome" : "tu navegador";

  async function handleCopy() {
    if (!href) return;
    setCopy((await copyText(href)) ? "copied" : "failed");
  }

  return (
    <div className="flex flex-col gap-3" role="note">
      <div className="flex flex-col gap-1 text-center">
        <p className="text-base font-semibold text-foreground">Abre Kibo en {target}</p>
        <p className="text-sm text-pretty text-muted-foreground">
          {appName ? `Estás dentro de ${appName}` : "Estás dentro de otra app"} y Google no
          deja entrar desde aquí. Abre Kibo en {target} para continuar con Google.
        </p>
      </div>

      {browser.os === "ios" ? (
        <p className="rounded-2xl border border-border bg-surface-muted px-4 py-3 text-sm text-pretty text-foreground">
          Toca el menú <strong className="font-semibold">···</strong> de arriba a la derecha y
          elige abrir en el navegador externo. Si no ves esa opción, copia el enlace y pégalo en
          Safari.
        </p>
      ) : null}

      {browser.os === "android" && href ? (
        <Pressable>
          <a
            href={androidChromeIntentUrl(href)}
            className={buttonClassName({ variant: "primary", size: "lg", className: "w-full gap-3" })}
          >
            <ExternalIcon />
            Abrir en Chrome
          </a>
        </Pressable>
      ) : null}

      <Pressable>
        <Button
          variant="secondary"
          size="lg"
          onClick={handleCopy}
          disabled={!href}
          className="w-full"
        >
          {copy === "copied" ? "Enlace copiado" : "Copiar enlace"}
        </Button>
      </Pressable>
      {copy === "failed" ? (
        <p className="text-center text-sm text-expense" role="alert">
          No pudimos copiar el enlace. Escribe usekibo.app en {target}.
        </p>
      ) : null}

      <p className="text-center text-xs text-pretty text-muted-foreground">
        También puedes entrar aquí con tu correo y contraseña.
      </p>
    </div>
  );
}
