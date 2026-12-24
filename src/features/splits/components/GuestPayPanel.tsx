"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { PAYMENT_QR_VERIFY_NOTE } from "@/features/payment-qr/domain/copy";
import {
  claimGuestShareAction,
  reportGuestPaidAction,
} from "@/features/splits/actions/guest.action";
import type { GuestView } from "@/features/splits/domain/guests";

type GuestPayPanelProps = {
  token: string;
  status: GuestView["status"];
  payerName: string;
  qr: { signedUrl: string; label: string | null; validityNote: string } | null;
};

/** Lo que el invitado ve sobre su pago: el QR, "Ya le pagué" o en qué quedó. */
export function GuestPayPanel({ token, status, payerName, qr }: GuestPayPanelProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function reportPaid() {
    setError(null);
    startTransition(async () => {
      const result = await reportGuestPaidAction(token);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (status === "reported_paid") {
    return (
      <Outcome tone="done" title={`Le avisaste a ${payerName}`}>
        Falta que lo confirme cuando le llegue.
      </Outcome>
    );
  }
  if (status === "paid") {
    return (
      <Outcome tone="done" title="Listo, ya está pagado">
        {payerName} marcó tu parte como pagada.
      </Outcome>
    );
  }
  if (status === "claimed") {
    return (
      <Outcome tone="done" title="Esta parte ya está en Kibo">
        Ábrela para ver cómo quedan las cuentas con {payerName}.
        <Button href="/" variant="secondary" className="mt-4 w-full">
          Abrir Kibo
        </Button>
      </Outcome>
    );
  }
  if (status === "voided") {
    return (
      <Outcome tone="info" title="Este gasto ya no existe">
        {payerName} lo eliminó, así que no tienes nada por pagar.
      </Outcome>
    );
  }
  if (status === "expired") {
    return (
      <Outcome tone="info" title="Este link venció">
        Pídele a {payerName} que te mande uno nuevo.
      </Outcome>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {qr ? (
        <div className="flex w-full flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de corta duración */}
          <img
            src={qr.signedUrl}
            alt={`QR de cobro de ${payerName}`}
            referrerPolicy="no-referrer"
            className="w-full max-w-56 rounded-2xl bg-white p-2"
          />
          <p className="text-center text-xs text-pretty text-muted-foreground">
            {qr.label ? `${qr.label} · ` : ""}
            {qr.validityNote} {PAYMENT_QR_VERIFY_NOTE}
          </p>
        </div>
      ) : (
        <p className="text-center text-sm text-pretty text-muted-foreground">
          Págale a {payerName} como lo hacen siempre.
        </p>
      )}

      <div className="flex w-full flex-col gap-2">
        <Button size="lg" className="w-full" onClick={reportPaid} loading={isPending}>
          Ya le pagué
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {payerName} lo confirma cuando le llegue.
        </p>
      </div>

      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}

type GuestJoinPanelProps = {
  token: string;
  payerName: string;
  signedIn: boolean;
};

/** Invita al invitado a llevar sus cuentas en Kibo, o a guardar la parte si ya tiene cuenta. */
export function GuestJoinPanel({ token, payerName, signedIn }: GuestJoinPanelProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function claim() {
    setError(null);
    startTransition(async () => {
      const result = await claimGuestShareAction(token);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/friends/${result.data.payerId}`);
    });
  }

  const loginHref = `/login?next=${encodeURIComponent(`/i/${token}`)}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <p className="text-[0.9375rem] font-semibold text-foreground">
          {signedIn ? "Guárdalo en tu Kibo" : "Lleva tus cuentas en Kibo"}
        </p>
        <p className="text-sm text-pretty text-muted-foreground">
          {signedIn
            ? `Queda como deuda con ${payerName} y le mandamos una solicitud de amistad.`
            : "Crea tu cuenta y esta parte pasa a tu Kibo."}
        </p>
      </div>
      {signedIn ? (
        <Button variant="secondary" className="w-full" onClick={claim} loading={isPending}>
          Guardar en mi Kibo
        </Button>
      ) : (
        <Button href={loginHref} variant="secondary" className="w-full">
          Crear cuenta o entrar
        </Button>
      )}
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}

function Outcome({
  tone,
  title,
  children,
}: {
  tone: "done" | "info";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <span
        aria-hidden
        className={`flex h-11 w-11 items-center justify-center rounded-full ${
          tone === "done" ? "bg-income/15 text-income" : "bg-surface-muted text-muted-foreground"
        }`}
      >
        {tone === "done" ? <CheckIcon /> : <InfoIcon />}
      </span>
      <p className="text-[0.9375rem] font-semibold text-foreground">{title}</p>
      <div className="flex w-full flex-col text-sm text-pretty text-muted-foreground">
        {children}
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M5 12l5 5L19 7" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8h.01M11 12h1v4h1" />
    </svg>
  );
}
