"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  PAYMENT_QR_REMINDER,
  PAYMENT_QR_VERIFY_NOTE,
} from "@/features/payment-qr/domain/copy";
import {
  claimGuestShareAction,
  reportGuestPaidAction,
} from "@/features/splits/actions/guest.action";
import type { GuestView } from "@/features/splits/domain/guests";

type GuestPayPanelProps = {
  token: string;
  status: GuestView["status"];
  payerName: string;
  amountLabel: string;
  signedIn: boolean;
  qr: { signedUrl: string; label: string | null; validityNote: string } | null;
};

/** Lo que el invitado puede hacer desde su link: pagar, avisar, guardar en Kibo. */
export function GuestPayPanel({
  token,
  status,
  payerName,
  amountLabel,
  signedIn,
  qr,
}: GuestPayPanelProps) {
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

  if (status === "paid") {
    return <Message title="Listo, ya está pagado">{payerName} marcó tu parte como pagada.</Message>;
  }
  if (status === "claimed") {
    return (
      <Message title="Esta parte ya está en Kibo">
        Se guardó en una cuenta de Kibo. Ábrela para ver cómo quedan las cuentas con {payerName}.
        <Button href="/" variant="secondary" className="mt-3 w-full">
          Abrir Kibo
        </Button>
      </Message>
    );
  }
  if (status === "voided") {
    return (
      <Message title="Este gasto ya no existe">
        {payerName} lo eliminó, así que no tienes nada por pagar.
      </Message>
    );
  }
  if (status === "expired") {
    return (
      <Message title="Este link venció">
        Pídele a {payerName} que te mande uno nuevo.
      </Message>
    );
  }

  const loginHref = `/login?next=${encodeURIComponent(`/i/${token}`)}`;

  return (
    <div className="flex flex-col gap-4">
      {qr ? (
        <div className="flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de corta duración */}
          <img
            src={qr.signedUrl}
            alt={`QR de cobro de ${payerName}`}
            referrerPolicy="no-referrer"
            className="w-full max-w-64 rounded-2xl bg-white p-2"
          />
          {qr.label ? (
            <p className="text-sm font-semibold text-foreground">{qr.label}</p>
          ) : null}
          <p className="text-center text-sm text-pretty text-muted-foreground">
            {PAYMENT_QR_REMINDER} Paga {amountLabel}.
          </p>
          <p className="text-center text-xs text-pretty text-muted-foreground">
            {qr.validityNote} {PAYMENT_QR_VERIFY_NOTE}
          </p>
        </div>
      ) : (
        <p className="text-sm text-pretty text-muted-foreground">
          Págale a {payerName} como lo hacen siempre y avísale desde aquí.
        </p>
      )}

      {status === "reported_paid" ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-pretty text-foreground">
          Le avisaste a {payerName} que ya pagaste. Falta que lo confirme cuando le llegue.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Button size="lg" className="w-full" onClick={reportPaid} loading={isPending}>
            Ya le pagué
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {qr
              ? "El pago se hace en la app de tu banco. Kibo no se entera: cuando pagues, avísale aquí."
              : `${payerName} confirma cuando le llegue.`}
          </p>
        </div>
      )}

      {error ? <Alert>{error}</Alert> : null}

      <div className="flex flex-col gap-2 border-t border-track pt-4">
        <p className="text-[0.9375rem] font-semibold text-foreground">
          ¿Quieres llevar tus cuentas con {payerName}?
        </p>
        <p className="text-sm text-pretty text-muted-foreground">
          {signedIn
            ? `Guarda esta parte en tu Kibo. Queda como deuda con ${payerName} y le mandamos una solicitud de amistad.`
            : "Crea tu cuenta y esta parte pasa a tu Kibo. La próxima vez te llega sola."}
        </p>
        {signedIn ? (
          <Button variant="secondary" className="w-full" onClick={claim} disabled={isPending}>
            Guardar en mi Kibo
          </Button>
        ) : (
          <Button href={loginHref} variant="secondary" className="w-full">
            Crear cuenta o entrar
          </Button>
        )}
      </div>
    </div>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[0.9375rem] font-semibold text-foreground">{title}</p>
      <div className="text-sm text-pretty text-muted-foreground">{children}</div>
    </div>
  );
}
