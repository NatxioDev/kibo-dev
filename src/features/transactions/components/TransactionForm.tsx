"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipScroller, ChoiceChip } from "@/components/ui/ChoiceChip";
import {
  errorProps,
  Field,
  focusFirstError,
  inputClassName,
  labelClassName,
  textareaClassName,
} from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Currency, type CurrencyCode } from "@/core/domain/value-objects";
import { accountIcon } from "@/features/accounts/components/accountIcon";
import { MerchantField } from "@/features/merchants/components/MerchantField";
import { useMerchantSuggestions } from "@/features/merchants/hooks/useMerchantSuggestions";
import { AmountInput } from "@/features/transactions/components/AmountInput";
import { CategoryPicker } from "@/features/transactions/components/CategoryPicker";
import {
  formatMoneyAmount,
  todayDateInputValue,
} from "@/features/transactions/components/formatters";
import { hasExtraDetails } from "@/features/transactions/domain/formDetails";
import { useTransactionFormWithActions } from "@/features/transactions/hooks/useTransactionFormWithActions";
import {
  DESCRIPTION_MAX_LENGTH,
  MERCHANT_MAX_LENGTH,
} from "@/features/transactions/schemas/transactionSchema";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import { SplitWithFriends } from "@/features/splits/components/SplitWithFriends";
import {
  TicketSplitSheet,
  type TicketSplitState,
} from "@/features/splits/components/TicketSplitSheet";
import { ItemizedSplitRow } from "@/features/splits/components/ItemizedSplitRow";
import type { ExpenseEditContext } from "@/features/splits/domain/models";
import { fromCents } from "@/features/splits/domain/splitAmount";
import { splitSubmitLabel } from "@/features/splits/domain/splitCopy";
import type { ItemizedDraft } from "@/features/splits/domain/itemizedPayload";
import { computeItemizedSplit } from "@/features/splits/domain/itemizedSplit";
import { PAYER_ID } from "@/features/splits/domain/ticketDraft";
import type { Transaction } from "@/features/transactions/types";

type TransactionFormProps = {
  mode: "create" | "edit" | "edit-bill";
  transaction?: Transaction;
  friends?: FriendProfile[];
  bill?: ExpenseEditContext | null;
  shareLock?: { payerName: string } | null;
  preset?: "debt";
  initialFriendId?: string | null;
};

const FIELD_ORDER = [
  "type",
  "amount",
  "currency",
  "split",
  "date",
  "account_id",
  "category_id",
  "payment_method_id",
  "merchant",
  "description",
] as const;

function itemizedSubmitLabel(draft: ItemizedDraft, currency: CurrencyCode): string {
  const result = computeItemizedSplit(draft);
  if (!result.success) return "Guardar gasto";
  const owed = result.data.participants.filter((p) => p.participantId !== PAYER_ID);
  const owedCents = owed.reduce((acc, p) => acc + p.totalCents, 0);
  return splitSubmitLabel(
    owed.filter((p) => p.totalCents > 0).length,
    formatMoneyAmount(fromCents(owedCents), currency),
  );
}

function yesterdayDateInputValue(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ChipSkeleton({ className }: { className: string }) {
  return (
    <ChipScroller>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          aria-hidden
          className={`shrink-0 animate-pulse rounded-2xl bg-surface-muted ${className}`}
        />
      ))}
    </ChipScroller>
  );
}

export function TransactionForm({
  mode,
  transaction,
  friends = [],
  bill = null,
  shareLock = null,
  preset,
  initialFriendId = null,
}: TransactionFormProps) {
  const router = useRouter();
  const {
    values,
    updateField,
    selectAccount,
    split,
    splitPreview,
    updateSplit,
    changeSplitMode,
    toggleFriend,
    addGuests,
    addDependent,
    setDependentOwner,
    removeGuest,
    setFriendAmount,
    setFriendPercent,
    fieldErrors,
    formError,
    accounts,
    categories,
    paymentMethods,
    loadingOptions,
    optionsError,
    loading,
    submit,
    requiresAccount,
    amountLocked,
    typeLocked,
    showSplit,
    splitRequired,
    isDebt,
    itemized,
    setItemized,
  } = useTransactionFormWithActions({
    mode,
    transaction,
    friends,
    bill,
    shareLock,
    preset,
    initialFriendId,
  });

  const [detailsOpen, setDetailsOpen] = useState(() =>
    mode !== "create" &&
    hasExtraDetails(
      bill
        ? {
            paymentMethodId: bill.paymentMethodId,
            merchant: bill.merchant,
            description: bill.description,
          }
        : {
            paymentMethodId: transaction?.payment_method_id,
            merchant: transaction?.merchant,
            description: transaction?.description,
          },
    ),
  );
  // KIBO-64: solo gastos en esta versión; se carga recién al abrir el bloque.
  const merchantSuggestions = useMerchantSuggestions(
    detailsOpen && values.type === "EXPENSE",
  );
  const [otherDate, setOtherDate] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticketState, setTicketState] = useState<TicketSplitState | null>(null);
  // La hoja queda montada al cerrarla, así no se pierde lo cargado (ni la foto
  // leída) hasta guardar el gasto o quitar el reparto. La clave la reinicia.
  const [ticketMounted, setTicketMounted] = useState(false);
  const [ticketKey, setTicketKey] = useState(0);
  const openTicket = () => {
    setTicketMounted(true);
    setTicketOpen(true);
  };
  // Con invitados sin cuenta (KIBO-182) se puede dividir por productos sin amigos.
  const canItemize = mode === "create" && !isDebt;
  const dateInputRef = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<Partial<Record<string, string>> | null>(null);
  const [focusToken, setFocusToken] = useState(0);

  useEffect(() => {
    if (focusToken === 0) return;
    const errors = pendingFocus.current;
    if (!errors) return;
    const frame = window.requestAnimationFrame(() => {
      pendingFocus.current = null;
      focusFirstError(errors, FIELD_ORDER);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusToken]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = submit();
    if (!errors) return;
    if (errors.payment_method_id || errors.merchant || errors.description) {
      setDetailsOpen(true);
    }
    pendingFocus.current = errors;
    setFocusToken((token) => token + 1);
  }

  function handleCancel() {
    const fallback =
      mode === "edit" && transaction
        ? `/transactions/${transaction.id}`
        : mode === "edit-bill" || isDebt
          ? "/friends"
          : "/transactions";
    if (window.history.length > 1) router.back();
    else router.push(fallback);
  }

  const today = todayDateInputValue();
  const yesterday = yesterdayDateInputValue();
  const currency = Currency.from(values.currency);
  const customDate = otherDate || (values.date !== today && values.date !== yesterday);
  const splitting =
    showSplit && split.enabled && split.friendIds.length > 0 && splitPreview.owedCents > 0;
  const detailsFilled = hasExtraDetails({
    paymentMethodId: values.payment_method_id,
    merchant: values.merchant,
    description: values.description,
  });

  function pickDate(date: string) {
    setOtherDate(false);
    updateField("date", date);
  }

  function pickOtherDate() {
    setOtherDate(true);
    window.requestAnimationFrame(() => {
      const input = dateInputRef.current;
      if (!input) return;
      input.focus();
      try {
        input.showPicker?.();
      } catch {
        // Algunos navegadores solo abren el selector con un toque directo.
      }
    });
  }

  const submitLabel = loading
    ? mode === "create"
      ? "Guardando…"
      : "Actualizando…"
    : isDebt
      ? "Guardar deuda"
      : mode !== "create"
        ? "Guardar cambios"
        : itemized && values.type === "EXPENSE"
          ? itemizedSubmitLabel(itemized, values.currency)
          : splitting
          ? splitSubmitLabel(
              split.friendIds.length,
              formatMoneyAmount(fromCents(splitPreview.owedCents), values.currency),
            )
          : values.type === "INCOME"
            ? "Guardar ingreso"
            : "Guardar gasto";

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-6">
      <Card className="flex flex-col gap-3 px-5 pt-4 pb-3 focus-within:ring-2 focus-within:ring-primary/50">
        <div className="flex items-center justify-between gap-3">
          {isDebt ? (
            <label htmlFor="amount" className={labelClassName}>
              Monto de la deuda
            </label>
          ) : (
            <div id="type" tabIndex={-1} className="rounded-control">
              <Segmented
                label="Tipo de transacción"
                value={values.type}
                disabled={loading || typeLocked}
                onChange={(value) => updateField("type", value)}
                options={[
                  { value: "EXPENSE", label: "Gasto" },
                  { value: "INCOME", label: "Ingreso" },
                ]}
                className="w-44 shadow-none"
              />
            </div>
          )}
          <Segmented
            label="Moneda"
            value={values.currency}
            disabled={loading || amountLocked}
            onChange={(value) => updateField("currency", value)}
            options={[
              { value: "BOB", label: "BOB" },
              { value: "USD", label: "USD" },
            ]}
            className="w-32 shadow-none"
          />
        </div>
        {isDebt ? null : (
          <label htmlFor="amount" className="sr-only">
            {showSplit && split.enabled ? "Total de la cuenta" : "Monto"}
          </label>
        )}
        <div className="flex items-baseline gap-2">
          <span
            aria-hidden
            className="font-display text-3xl font-bold tracking-tight text-muted-foreground"
          >
            {currency.symbol}
          </span>
          <AmountInput
            id="amount"
            name="amount"
            autoComplete="off"
            currency={currency}
            value={values.amount}
            disabled={loading || amountLocked}
            onValueChange={(amount) => updateField("amount", amount)}
            {...errorProps("amount", fieldErrors.amount)}
            className={`w-full min-w-0 bg-transparent font-display text-5xl font-extrabold tracking-[-0.045em] tabular-nums placeholder:text-muted-foreground/60 focus-visible:outline-none ${
              values.type === "INCOME" ? "text-income" : "text-foreground"
            }`}
          />
        </div>
        {showSplit && split.enabled && !isDebt ? (
          <p aria-hidden className="-mt-2 text-sm text-muted-foreground">
            Total de la cuenta
          </p>
        ) : null}
        {fieldErrors.amount || fieldErrors.currency ? (
          <p id="amount-error" className="text-sm text-expense" aria-live="polite">
            {fieldErrors.amount ?? fieldErrors.currency}
          </p>
        ) : null}

        {showSplit && itemized ? (
          <div className="-mx-3 flex flex-col gap-1 border-t border-track pt-2">
            <ItemizedSplitRow
              draft={itemized}
              friends={friends}
              currency={values.currency}
              disabled={loading}
              onEdit={openTicket}
              onRemove={() => {
                setItemized(null);
                setTicketState(null);
                setTicketOpen(false);
                setTicketMounted(false);
                setTicketKey((key) => key + 1);
              }}
            />
          </div>
        ) : null}

        {showSplit && !itemized ? (
          <div className="-mx-3 flex flex-col gap-1 border-t border-track pt-2">
            <SplitWithFriends
              onItemized={
                canItemize
                  ? () => {
                      updateSplit({ enabled: false });
                      openTicket();
                    }
                  : undefined
              }
              enabled={split.enabled}
              onEnabledChange={(enabled) => updateSplit({ enabled })}
              required={splitRequired}
              isDebt={isDebt}
              payerConsumes={split.payerConsumes}
              onPayerConsumesChange={(payerConsumes) => updateSplit({ payerConsumes })}
              mode={split.mode}
              onModeChange={changeSplitMode}
              friends={friends}
              selectedIds={split.friendIds}
              onToggleFriend={toggleFriend}
              guests={split.guests}
              onAddGuests={addGuests}
              onAddDependent={mode === "create" ? addDependent : undefined}
              onDependentOwnerChange={setDependentOwner}
              onRemoveGuest={removeGuest}
              payerAmount={split.payerAmount}
              onPayerAmount={(payerAmount) => updateSplit({ payerAmount })}
              friendAmounts={split.friendAmounts}
              onFriendAmount={setFriendAmount}
              payerPercent={split.payerPercent}
              onPayerPercent={(payerPercent) => updateSplit({ payerPercent })}
              friendPercents={split.friendPercents}
              onFriendPercent={setFriendPercent}
              preview={splitPreview}
              totalAmount={values.amount}
              currency={values.currency}
              disabled={loading}
              amountsLocked={amountLocked}
              amountsLockedReason={bill?.amountsLockedReason ?? null}
              error={fieldErrors.split}
            />
          </div>
        ) : null}
      </Card>

      {ticketMounted ? (
        <TicketSplitSheet
          key={ticketKey}
          open={ticketOpen}
          onClose={() => setTicketOpen(false)}
          friends={friends}
          currency={values.currency}
          initial={ticketState}
          onDone={(draft, totalCents, state) => {
            setItemized(draft, totalCents);
            setTicketState(state);
            setTicketOpen(false);
          }}
        />
      ) : null}

      {shareLock ? (
        <Alert>
          Esta es tu parte de un gasto de {shareLock.payerName}. El monto lo define quien pagó.
          Tú puedes cambiar la categoría y la nota.
        </Alert>
      ) : null}

      <Field label="Fecha" errorFor="date" error={fieldErrors.date}>
        <div role="group" aria-label="Fecha" className="grid grid-cols-3 gap-2">
          {(
            [
              { key: "today", label: "Hoy", selected: !customDate && values.date === today },
              {
                key: "yesterday",
                label: "Ayer",
                selected: !customDate && values.date === yesterday,
              },
              { key: "other", label: "Otra fecha", selected: customDate },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={option.selected}
              disabled={loading}
              onClick={() => {
                if (option.key === "other") pickOtherDate();
                else pickDate(option.key === "today" ? today : yesterday);
              }}
              className={`h-12 min-w-0 rounded-2xl border px-2 text-sm font-semibold shadow-card transition-colors disabled:opacity-60 ${
                option.selected
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "glass border-border bg-surface text-foreground hover:bg-surface-muted"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {customDate ? (
          <input
            ref={dateInputRef}
            id="date"
            name="date"
            type="date"
            aria-label="Elegir fecha"
            value={values.date}
            max={today}
            disabled={loading}
            onChange={(event) => updateField("date", event.target.value)}
            {...errorProps("date", fieldErrors.date)}
            className={inputClassName}
          />
        ) : null}
      </Field>

      <Field label="Cuenta" errorFor="account_id" error={fieldErrors.account_id}>
        {loadingOptions ? (
          <div className="grid grid-cols-3 gap-2" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-16 animate-pulse rounded-2xl bg-surface-muted" />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <p
            id="account_id"
            tabIndex={-1}
            className="rounded-2xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground"
          >
            Aún no tienes cuentas; este movimiento se guardará sin cuenta.{" "}
            <Link
              href="/settings/accounts/new"
              className="font-semibold text-primary hover:opacity-80"
            >
              Crear una cuenta
            </Link>
          </p>
        ) : (
          <div
            id="account_id"
            tabIndex={-1}
            role="group"
            aria-label="Cuenta"
            className="grid grid-cols-3 gap-2 rounded-2xl"
          >
            {!requiresAccount ? (
              <ChoiceChip
                selected={values.account_id === ""}
                disabled={loading}
                onSelect={() => updateField("account_id", "")}
                className="h-16 w-full min-w-0 px-2 text-sm"
              >
                Sin cuenta
              </ChoiceChip>
            ) : null}
            {accounts.map((account) => (
              <ChoiceChip
                key={account.id}
                icon={accountIcon(account.type)}
                selected={values.account_id === account.id}
                disabled={loading}
                onSelect={() => selectAccount(account.id)}
                className="h-16 w-full min-w-0 px-2 text-sm"
              >
                {account.name}
              </ChoiceChip>
            ))}
          </div>
        )}
      </Field>

      <Field label="Categoría" errorFor="category_id" error={fieldErrors.category_id}>
        {loadingOptions ? (
          <ChipSkeleton className="h-20 w-24" />
        ) : (
          <CategoryPicker
            categories={categories}
            value={values.category_id}
            onChange={(categoryId) => updateField("category_id", categoryId)}
            disabled={loading}
          />
        )}
      </Field>

      <button
        type="button"
        aria-expanded={detailsOpen}
        aria-controls="transaction-details"
        onClick={() => setDetailsOpen((open) => !open)}
        className="glass flex min-h-14 w-full items-center gap-3 rounded-card border border-border bg-surface px-4 text-left shadow-card transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold text-foreground">
          Método, comercio y nota
        </span>
        <span className="shrink-0 text-sm font-semibold text-muted-foreground">
          {detailsOpen ? "Ocultar" : detailsFilled ? "Editar" : "Añadir"}
        </span>
        <DetailsChevron open={detailsOpen} />
      </button>

      {detailsOpen ? (
        <div id="transaction-details" className="flex flex-col gap-6">
          <Field
            label="Método de pago"
            errorFor="payment_method_id"
            error={fieldErrors.payment_method_id}
          >
            {loadingOptions ? (
              <ChipSkeleton className="h-12 w-28" />
            ) : (
              <div
                id="payment_method_id"
                tabIndex={-1}
                role="group"
                aria-label="Método de pago"
                className="grid grid-cols-3 gap-2 rounded-2xl"
              >
                <ChoiceChip
                  selected={values.payment_method_id === ""}
                  disabled={loading}
                  onSelect={() => updateField("payment_method_id", "")}
                  className="h-12 w-full min-w-0 px-2 text-sm"
                >
                  Sin método
                </ChoiceChip>
                {paymentMethods.map((method) => (
                  <ChoiceChip
                    key={method.id}
                    selected={values.payment_method_id === method.id}
                    disabled={loading}
                    onSelect={() => updateField("payment_method_id", method.id)}
                    className="h-12 w-full min-w-0 px-2 text-sm"
                  >
                    {method.name}
                  </ChoiceChip>
                ))}
              </div>
            )}
          </Field>

          <Field
            label={
              <>
                Comercio <span className="font-medium tracking-normal opacity-70">· opcional</span>
              </>
            }
            htmlFor="merchant"
            error={fieldErrors.merchant}
          >
            {values.type === "EXPENSE" ? (
              <MerchantField
                id="merchant"
                value={values.merchant}
                onChange={(merchant) => updateField("merchant", merchant)}
                frequent={merchantSuggestions.frequent}
                known={merchantSuggestions.known}
                disabled={loading}
                maxLength={MERCHANT_MAX_LENGTH}
                placeholder="Ej. Supermercado Hipermaxi…"
                invalid={Boolean(fieldErrors.merchant)}
                describedBy={fieldErrors.merchant ? "merchant-error" : undefined}
              />
            ) : (
              <input
                id="merchant"
                name="merchant"
                type="text"
                autoComplete="off"
                maxLength={MERCHANT_MAX_LENGTH}
                value={values.merchant}
                disabled={loading}
                onChange={(event) => updateField("merchant", event.target.value)}
                {...errorProps("merchant", fieldErrors.merchant)}
                className={inputClassName}
                placeholder="Ej. Supermercado Hipermaxi…"
              />
            )}
          </Field>

          <Field
            label={
              <>
                Nota <span className="font-medium tracking-normal opacity-70">· opcional</span>
              </>
            }
            htmlFor="description"
            error={fieldErrors.description}
            hint={
              <span
                className={`block text-right tabular-nums ${
                  values.description.length > DESCRIPTION_MAX_LENGTH ? "text-expense" : ""
                }`}
              >
                {values.description.length}/{DESCRIPTION_MAX_LENGTH}
              </span>
            }
          >
            <textarea
              id="description"
              name="description"
              rows={3}
              maxLength={DESCRIPTION_MAX_LENGTH}
              value={values.description}
              disabled={loading}
              onChange={(event) => updateField("description", event.target.value)}
              {...errorProps("description", fieldErrors.description)}
              className={textareaClassName}
              placeholder="Añade un detalle…"
            />
          </Field>
        </div>
      ) : null}

      {optionsError ? <Alert>{optionsError}</Alert> : null}
      {formError ? <Alert>{formError}</Alert> : null}

      <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 flex flex-col gap-2">
        <Button type="submit" size="lg" loading={loading} className="w-full">
          {submitLabel}
        </Button>
      </div>
      <Button variant="ghost" onClick={handleCancel} disabled={loading} className="-mt-3">
        Cancelar
      </Button>
    </form>
  );
}

function DetailsChevron({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
