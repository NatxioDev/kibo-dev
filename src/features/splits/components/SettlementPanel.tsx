"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { HowItWorks } from "@/components/ui/HowItWorks";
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
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(false);
  const iPay = toCents(balance.iCanPay) > 0;
  const max = iPay ? balance.iCanPay : balance.theyCanPay;
  const [amount, setAmount] = useState(String(max));
  const currency = Currency.from(balance.currency);
  const numeric = Number(amount);
  const labelAmount =
    Number.isFinite(numeric) && toCents(numeric) > 0 ? numeric : max;
  const copy = settlementPaymentCopy({
    iPay,
    name,
    amountLabel: formatMoneyAmount(labelAmount, balance.currency),
  });

  function submit() {
    const value = Number(amount);
    if (!Number.isFinite(value) || toCents(value) <= 0) {
      setError("Escribe un monto mayor que 0.");
      return;
    }
    if (toCents(value) > toCents(max)) {
      setError(`El máximo que puedes registrar es ${formatMoneyAmount(max, balance.currency)}.`);
      return;
    }
    setError(null);
    setSent(true);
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
        setSent(false);
        setError(result.error);
        return;
      }
      showToast(
        iPay ? `Pago enviado a ${name}, falta que confirme` : "Pago confirmado",
      );
      router.refresh();
    });
  }

  if (sent) {
    return (
      <p className="text-sm font-semibold text-foreground">
        {iPay ? `Pago enviado a ${name}. Falta que confirme.` : "Pago confirmado."}
      </p>
    );
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} className="w-full">
        {copy.trigger}
      </Button>
      <BottomSheet
        open={open}
        title={copy.title}
        description={copy.description}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
      >
        <form
          id={`pagar-${balance.currency}`}
          className="flex flex-col gap-3 pb-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {iPay ? paymentQr : null}
          <p className="text-sm text-pretty text-foreground">
            {iPay
              ? `Puedes pagar hasta ${formatMoneyAmount(max, balance.currency)}.`
              : `${name} te debe ${formatMoneyAmount(max, balance.currency)}.`}
          </p>
          <label className="flex flex-col gap-2" htmlFor={`settle-${balance.currency}`}>
            <span className="text-sm font-semibold text-muted-foreground">Monto</span>
            <AmountInput
              id={`settle-${balance.currency}`}
              name={`settle-${balance.currency}`}
              autoComplete="off"
              currency={currency}
              value={amount}
              disabled={pending}
              onValueChange={setAmount}
              className="h-12 rounded-2xl border border-border bg-surface px-3 tabular-nums"
            />
          </label>
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" size="lg" loading={pending} className="w-full">
            {pending ? "Enviando…" : iPay ? "Ya pagué" : "Registrar pago"}
          </Button>
          <HowItWorks>
            {iPay
              ? "El saldo baja cuando confirme que lo recibió. Kibo no mueve el dinero: el pago se hace en tu banco."
              : "Registrar un pago recibido no entra a tus movimientos. El saldo baja al momento."}
          </HowItWorks>
        </form>
      </BottomSheet>
    </>
  );
}
