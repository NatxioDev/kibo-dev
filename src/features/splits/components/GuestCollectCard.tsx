"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { showToast } from "@/components/ui/Toast";
import { ProfileAvatar } from "@/features/profile/components/ProfileAvatar";
import {
  setGuestPaidAction,
  shareGuestLinkAction,
} from "@/features/splits/actions/guest.action";
import {
  guestShareMessage,
  guestStatusLabel,
  type ExpenseGuest,
} from "@/features/splits/domain/guests";
import { fromCents, toCents } from "@/features/splits/domain/splitAmount";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type GuestCollectCardProps = {
  expenseId: string;
  merchant: string | null;
  guests: ExpenseGuest[];
  /** Si quien pagó tiene un QR de cobro guardado, puede mostrarlo en los links. */
  hasPaymentQr: boolean;
  expenseActive: boolean;
};

/**
 * Invitados sin cuenta de un gasto (KIBO-182): quien pagó les manda su link
 * y marca quién ya le pagó.
 */
export function GuestCollectCard({
  expenseId,
  merchant,
  guests,
  hasPaymentQr,
  expenseActive,
}: GuestCollectCardProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [showQr, setShowQr] = useState(() => guests.some((guest) => guest.showPaymentQr));
  // El link se pide primero y se comparte con un toque aparte: iOS solo abre
  // la hoja de compartir si viene directo de un toque.
  const [ready, setReady] = useState<{ name: string; text: string } | null>(null);

  const open = guests.filter(
    (guest) => guest.status === "pending" || guest.status === "reported_paid",
  );
  const currency = guests[0]?.currency ?? "BOB";
  const openCents = open.reduce((sum, guest) => sum + toCents(guest.amount), 0);

  async function prepareLink(guest: ExpenseGuest) {
    setBusyId(guest.id);
    const result = await shareGuestLinkAction(guest.id, hasPaymentQr && showQr);
    setBusyId(null);
    if (!result.success) {
      showToast(result.error);
      return;
    }

    const url = `${window.location.origin}/i/${result.data.token}`;
    setReady({
      name: guest.name,
      text: guestShareMessage({
        guestName: guest.name,
        amountLabel: formatMoneyAmount(guest.amount, guest.currency),
        merchant,
        url,
      }),
    });
  }

  async function shareReady() {
    if (!ready) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: ready.text });
        setReady(null);
        return;
      } catch (cause) {
        // Cerrar la hoja de compartir no es un error.
        if (cause instanceof DOMException && cause.name === "AbortError") return;
      }
    }
    await copyReady();
  }

  async function copyReady() {
    if (!ready) return;
    try {
      await navigator.clipboard.writeText(ready.text);
      showToast(`Copiamos el mensaje para ${ready.name}. Pégalo en el chat.`);
      setReady(null);
    } catch {
      showToast("No pudimos copiar el mensaje. Mantén apretado el texto para copiarlo.");
    }
  }

  function setPaid(guest: ExpenseGuest, paid: boolean) {
    setBusyId(guest.id);
    startTransition(async () => {
      const result = await setGuestPaidAction(guest.id, expenseId, paid);
      setBusyId(null);
      if (!result.success) {
        showToast(result.error);
        return;
      }
      showToast(paid ? `${guest.name} quedó como pagado` : `${guest.name} vuelve a por cobrar`);
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="guests-title"
      className="glass flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="guests-title" className="text-[0.9375rem] font-semibold text-foreground">
          {open.length === 0
            ? "Invitados sin Kibo"
            : open.length === 1
              ? "1 invitado por cobrar"
              : `${open.length} invitados por cobrar`}
        </h2>
        {open.length > 0 ? (
          <span className="text-[0.9375rem] font-semibold tabular-nums text-income">
            {formatMoneyAmount(fromCents(openCents), currency)}
          </span>
        ) : null}
      </div>

      {expenseActive && open.length > 0 ? (
        <p className="text-sm text-pretty text-muted-foreground">
          Mándale a cada uno su link con lo que te debe. Cuando te llegue el pago, márcalo como
          pagado.
        </p>
      ) : null}

      {expenseActive && open.length > 0 && hasPaymentQr ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-muted px-3 py-2.5">
          <span className="text-sm text-pretty text-foreground">
            Mostrar tu QR de cobro en los links que mandes
          </span>
          <Switch
            checked={showQr}
            onChange={setShowQr}
            label="Mostrar tu QR de cobro en los links"
          />
        </div>
      ) : null}

      <ul className="flex flex-col divide-y divide-track">
        {guests.map((guest) => {
          const busy = busyId === guest.id || (isPending && busyId === guest.id);
          const isOpen = guest.status === "pending" || guest.status === "reported_paid";
          return (
            <li key={guest.id} className="flex min-h-14 items-center gap-3 py-2.5">
              <span aria-hidden className="shrink-0">
                <ProfileAvatar avatarUrl={null} name={guest.name} size={32} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {guest.name}
                </span>
                <span className="block truncate text-sm tabular-nums text-muted-foreground">
                  {formatMoneyAmount(guest.amount, guest.currency)} · {guestStatusLabel(guest.status)}
                </span>
              </span>
              {expenseActive && isOpen ? (
                <span className="flex shrink-0 gap-2">
                  {guest.status === "reported_paid" ? (
                    <Button
                      size="sm"
                      onClick={() => setPaid(guest, true)}
                      disabled={busy}
                      aria-label={`Confirmar el pago de ${guest.name}`}
                    >
                      Confirmar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void prepareLink(guest)}
                      disabled={busy}
                      aria-label={`Enviar el link a ${guest.name}`}
                    >
                      Enviar link
                    </Button>
                  )}
                  {guest.status === "pending" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPaid(guest, true)}
                      disabled={busy}
                      aria-label={`Marcar que ${guest.name} ya pagó`}
                    >
                      Pagó
                    </Button>
                  ) : null}
                </span>
              ) : guest.status === "paid" && expenseActive ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setPaid(guest, false)}
                  disabled={busy}
                  aria-label={`Volver a poner a ${guest.name} por cobrar`}
                >
                  Deshacer
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <BottomSheet
        open={ready !== null}
        title={ready ? `Link para ${ready.name}` : "Link"}
        description="Lo ve sin cuenta. Vence en 30 días; si vence, mándale uno nuevo."
        onClose={() => setReady(null)}
        footer={
          <div className="flex flex-col gap-2">
            <Button type="button" size="lg" className="w-full" onClick={() => void shareReady()}>
              Compartir
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => void copyReady()}
            >
              Copiar mensaje
            </Button>
          </div>
        }
      >
        {ready ? (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-pretty break-words text-foreground select-text">
            {ready.text}
          </p>
        ) : null}
      </BottomSheet>
    </section>
  );
}
