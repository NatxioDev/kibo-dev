"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { HowItWorks } from "@/components/ui/HowItWorks";
import { Segmented } from "@/components/ui/Segmented";
import { showToast } from "@/components/ui/Toast";
import { Currency } from "@/core/domain/value-objects";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import {
  recordReceivedPaymentAction,
  requestSettlementAction,
} from "@/features/splits/actions/split.action";
import { PendingSettlementCard } from "@/features/splits/components/PendingSettlementCard";
import type { CurrencyBalance, SettlementView } from "@/features/splits/domain/models";
import { settlementPaymentCopy } from "@/features/splits/domain/settlementCopy";
import { shortName } from "@/features/splits/domain/splitCopy";
import { toCents } from "@/features/splits/domain/splitAmount";
import { AmountInput } from "@/features/transactions/components/AmountInput";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type SettlementPanelProps = {
  profile: FriendProfile;
  balances: CurrencyBalance[];
  pending: SettlementView[];
  paymentQr?: ReactNode;
};

export function SettlementPanel({
  profile,
  balances,
  pending,
  paymentQr,
}: SettlementPanelProps) {
  const name = friendName(profile);
  const payable = balances.filter(
    (balance) => toCents(balance.iCanPay) > 0 || toCents(balance.theyCanPay) > 0,
  );
  const quiet =
    pending.length === 0 &&
    payable.length === 0 &&
    balances.every((balance) => !balance.inReview);

  if (quiet) return null;

  return (
    <div className="flex flex-col gap-4">
      {payable.map((balance) => (
        <PayForm
          key={balance.currency}
          profile={profile}
          balance={balance}
          name={name}
          paymentQr={paymentQr}
        />
      ))}
      {pending.map((settlement) => (
        <PendingSettlementCard
          key={settlement.id}
          settlement={settlement}
          counterparty={profile}
          role={settlement.debtorId === profile.id ? "creditor" : "debtor"}
        />
      ))}
      {payable.length === 0 && pending.length === 0 ? (
        <p className="text-sm text-pretty text-muted-foreground">
          Hay una parte en disputa. No se puede saldar hasta resolverla.
        </p>
      ) : null}
    </div>
  );
}

function PayForm({
  profile,
  balance,
  name,
  paymentQr,
}: {
  profile: FriendProfile;
  balance: CurrencyBalance;
  name: string;
  paymentQr?: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<"all" | "other">("all");
  const [custom, setCustom] = useState("");
  const iPay = toCents(balance.iCanPay) > 0;
  const max = iPay ? balance.iCanPay : balance.theyCanPay;
  const currency = Currency.from(balance.currency);
  const short = shortName(name);
  const value = choice === "all" ? max : Number(custom);
  const valid = Number.isFinite(value) && toCents(value) > 0 && toCents(value) <= toCents(max);
  const maxLabel = formatMoneyAmount(max, balance.currency);
  const amountLabel = formatMoneyAmount(valid ? value : max, balance.currency);
  const copy = settlementPaymentCopy({ iPay, name, amountLabel: maxLabel });
  const formId = `pagar-${balance.currency}`;

  function openSheet() {
    setChoice("all");
    setCustom("");
    setError(null);
    setOpen(true);
  }

  function submit() {
    if (!Number.isFinite(value) || toCents(value) <= 0) {
      setError("Escribe un monto mayor que 0.");
      return;
    }
    if (toCents(value) > toCents(max)) {
      setError(`El máximo que puedes registrar es ${maxLabel}.`);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = iPay
        ? await requestSettlementAction({
            userId: profile.id,
            amount: value,
            currency: balance.currency,
          })
        : await recordReceivedPaymentAction({
            userId: profile.id,
            amount: value,
            currency: balance.currency,
          });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(false);
      showToast(
        iPay ? `Pago enviado a ${name}, falta que confirme` : "Pago confirmado",
      );
      router.refresh();
    });
  }

  const footer = (
    <Button
      type="submit"
      form={formId}
      size="lg"
      loading={pending}
      className="w-full"
    >
      {pending
        ? "Enviando…"
        : iPay
          ? `Ya pagué ${amountLabel}`
          : `Registrar pago de ${amountLabel}`}
    </Button>
  );

  return (
    <>
      <Button type="button" onClick={openSheet} disabled={pending} className="w-full">
        {copy.trigger}
      </Button>
      <BottomSheet
        open={open}
        title={copy.title}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
        footer={footer}
      >
        <form
          id={formId}
          noValidate
          className="flex flex-col gap-5 pb-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <section className="flex flex-col gap-3" aria-label="Monto">
            {choice === "all" ? (
              <p className="font-display text-5xl font-extrabold tracking-[-0.045em] text-foreground tabular-nums">
                {maxLabel}
              </p>
            ) : (
              <div className="flex flex-col gap-1">
                <label htmlFor={`settle-${balance.currency}`} className="sr-only">
                  Monto
                </label>
                <div className="flex items-baseline gap-2">
                  <span
                    aria-hidden
                    className="font-display text-3xl font-bold tracking-tight text-muted-foreground"
                  >
                    {currency.symbol}
                  </span>
                  <AmountInput
                    id={`settle-${balance.currency}`}
                    name={`settle-${balance.currency}`}
                    autoComplete="off"
                    autoFocus
                    currency={currency}
                    value={custom}
                    disabled={pending}
                    onValueChange={(next) => {
                      setCustom(next);
                      setError(null);
                    }}
                    aria-describedby={`settle-${balance.currency}-max`}
                    className="w-full min-w-0 bg-transparent font-display text-5xl font-extrabold tracking-[-0.045em] tabular-nums placeholder:text-muted-foreground/60 focus-visible:outline-none"
                  />
                </div>
                <p
                  id={`settle-${balance.currency}-max`}
                  className="text-sm text-muted-foreground"
                >
                  {iPay ? `Puedes pagar hasta ${maxLabel}.` : `${short} te debe ${maxLabel}.`}
                </p>
              </div>
            )}
            <Segmented
              label="Cuánto"
              value={choice}
              disabled={pending}
              onChange={(next) => {
                setChoice(next);
                setError(null);
              }}
              options={[
                {
                  value: "all",
                  label: iPay ? "Todo lo que debes" : "Todo lo que te debe",
                },
                { value: "other", label: "Otro monto" },
              ]}
            />
          </section>

          {iPay ? (
            <ol className="flex flex-col gap-3">
              <Step number={1}>
                Abre la app de tu banco y paga {amountLabel} a {short}.
              </Step>
              <Step number={2}>
                Vuelve aquí y toca «Ya pagué». El saldo baja cuando {short} confirme que lo
                recibió.
              </Step>
            </ol>
          ) : null}

          {iPay ? paymentQr : null}

          {!iPay ? (
            <HowItWorks>
              Registrar un pago recibido no entra a tus movimientos. El saldo baja al momento.
            </HowItWorks>
          ) : null}

          {error ? <Alert>{error}</Alert> : null}
        </form>
      </BottomSheet>
    </>
  );
}

function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
      >
        {number}
      </span>
      <span className="pt-0.5 text-sm text-pretty text-foreground">{children}</span>
    </li>
  );
}
