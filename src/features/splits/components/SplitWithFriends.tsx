"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Currency } from "@/core/domain/value-objects";
import type { CurrencyCode } from "@/core/domain/value-objects";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import { ProfileAvatar } from "@/features/profile/components/ProfileAvatar";
import {
  guestProfile,
  parseGuestNames,
  type DraftGuest,
} from "@/features/splits/domain/guests";
import { isDependent, responsibleLabel } from "@/features/splits/domain/dependents";
import { DependentsSection } from "@/features/splits/components/DependentsSection";
import { distributeRemainder, fromCents } from "@/features/splits/domain/splitAmount";
import {
  shortName,
  splitOwedLabel,
  splitPeopleLabel,
} from "@/features/splits/domain/splitCopy";
import {
  sanitizePercentInput,
  type SplitFormMode,
  type SplitPreview,
} from "@/features/splits/domain/splitPreview";
import { AmountInput } from "@/features/transactions/components/AmountInput";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type SplitWithFriendsProps = {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  /** Deudas y gastos ya compartidos: el reparto no se puede quitar. */
  required: boolean;
  /** Deuda: pagaste tú por otros, así que no hay "Tú" en el reparto. */
  isDebt?: boolean;
  payerConsumes: boolean;
  onPayerConsumesChange: (value: boolean) => void;
  mode: SplitFormMode;
  onModeChange: (mode: SplitFormMode) => void;
  friends: FriendProfile[];
  selectedIds: string[];
  onToggleFriend: (id: string) => void;
  /** Invitados sin cuenta (KIBO-182). Sus ids también van en selectedIds. */
  guests?: DraftGuest[];
  onAddGuests?: (names: string[]) => void;
  onRemoveGuest?: (id: string) => void;
  /** Niños a cargo: invitados con responsibleId. Se quitan con onRemoveGuest. */
  onAddDependent?: (name: string) => void;
  onDependentOwnerChange?: (kidId: string, ownerId: string) => void;
  payerAmount: string;
  onPayerAmount: (value: string) => void;
  friendAmounts: Record<string, string>;
  onFriendAmount: (id: string, value: string) => void;
  payerPercent: string;
  onPayerPercent: (value: string) => void;
  friendPercents: Record<string, string>;
  onFriendPercent: (id: string, value: string) => void;
  preview: SplitPreview;
  totalAmount: string;
  currency: CurrencyCode;
  disabled?: boolean;
  amountsLocked?: boolean;
  /** Texto que explica por qué el reparto no se puede cambiar. */
  amountsLockedReason?: string | null;
  error?: string;
  /** Abre el reparto por productos. Sin esto no se ofrece. */
  onItemized?: () => void;
};

/**
 * Fila "Dividir" debajo del monto. Al tocarla se abre una hoja con quiénes
 * consumieron, el tipo de reparto y cuánto pone cada uno.
 */
export function SplitWithFriends(props: SplitWithFriendsProps) {
  const {
    enabled,
    onEnabledChange,
    required,
    isDebt = false,
    selectedIds,
    friends,
    guests = [],
    preview,
    currency,
    totalAmount,
    disabled = false,
    error,
  } = props;
  const [open, setOpen] = useState(false);

  const total = Number(totalAmount);
  const hasTotal = Number.isFinite(total) && total > 0;
  const selected = selectedPeople(friends, guests, selectedIds);
  const names = selected.map(friendName);
  const active = enabled && selected.length > 0;
  const owedLabel = formatMoneyAmount(fromCents(preview.owedCents), currency);

  function openSheet() {
    if (!enabled) onEnabledChange(true);
    setOpen(true);
  }

  function closeSheet() {
    setOpen(false);
    if (!required && selectedIds.length === 0) onEnabledChange(false);
  }

  function removeSplit() {
    setOpen(false);
    onEnabledChange(false);
  }

  const title = active
    ? splitPeopleLabel(names)
    : isDebt
      ? "¿Quién te debe?"
      : "Dividir con amigos";
  const subtitle = active
    ? hasTotal
      ? splitOwedLabel(names, owedLabel)
      : "Escribe el monto para ver el reparto"
    : isDebt
      ? "Elige a la persona"
      : "Cada uno paga su parte";

  return (
    <>
      <button
        id="split"
        type="button"
        onClick={openSheet}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...(error ? { "aria-invalid": true, "aria-describedby": "split-error" } : {})}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-1 py-1.5 text-left transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60"
      >
        {active ? (
          <AvatarStack friends={selected} />
        ) : (
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-foreground"
          >
            <PeopleIcon />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-semibold text-foreground">
            {title}
          </span>
          <span
            className={`mt-0.5 block truncate text-sm tabular-nums ${
              active && hasTotal ? "font-semibold text-income" : "text-muted-foreground"
            }`}
          >
            {subtitle}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-muted-foreground">
          {active ? "Editar" : "Añadir"}
        </span>
        <Chevron />
      </button>
      {error && !open ? (
        <p id="split-error" className="px-1 text-sm text-expense" aria-live="polite">
          {error}
        </p>
      ) : null}

      <SplitSheet
        {...props}
        open={open}
        onClose={closeSheet}
        onRemove={required ? null : removeSplit}
        hasTotal={hasTotal}
        total={total}
        selected={selected}
        owedLabel={owedLabel}
      />
    </>
  );
}

type SplitSheetProps = SplitWithFriendsProps & {
  open: boolean;
  onClose: () => void;
  onRemove: (() => void) | null;
  hasTotal: boolean;
  total: number;
  selected: FriendProfile[];
  owedLabel: string;
};

/** Amigos e invitados del reparto, en el orden en que se sumaron. */
function selectedPeople(
  friends: FriendProfile[],
  guests: DraftGuest[],
  selectedIds: string[],
): FriendProfile[] {
  const people = new Map<string, FriendProfile>();
  for (const friend of friends) people.set(friend.id, friend);
  for (const guest of guests) people.set(guest.id, guestProfile(guest));
  return selectedIds.flatMap((id) => {
    const person = people.get(id);
    return person ? [person] : [];
  });
}

function SplitSheet({
  open,
  onClose,
  onRemove,
  hasTotal,
  total,
  selected,
  owedLabel,
  isDebt = false,
  payerConsumes,
  onPayerConsumesChange,
  mode,
  onModeChange,
  friends,
  selectedIds,
  onToggleFriend,
  guests = [],
  onAddGuests,
  onRemoveGuest,
  onAddDependent,
  onDependentOwnerChange,
  payerAmount,
  onPayerAmount,
  friendAmounts,
  onFriendAmount,
  payerPercent,
  onPayerPercent,
  friendPercents,
  onFriendPercent,
  preview,
  currency,
  disabled = false,
  amountsLocked = false,
  amountsLockedReason = null,
  error,
  onItemized,
}: SplitSheetProps) {
  const [query, setQuery] = useState("");
  const [guestName, setGuestName] = useState("");
  const canAddGuests = Boolean(onAddGuests) && !amountsLocked;
  const kids = guests.filter(isDependent);
  const adultGuests = guests.filter((guest) => !isDependent(guest));
  const canAddKids = Boolean(onAddDependent) && !amountsLocked;
  const kidOwner = new Map(kids.map((kid) => [kid.id, kid.responsibleId ?? "me"]));
  // Quien puede pagar por un niño: tú y los adultos del reparto.
  const owners = [
    { id: "me", name: "Tú" },
    ...selected
      .filter((person) => !kidOwner.has(person.id))
      .map((person) => ({ id: person.id, name: shortName(friendName(person)) })),
  ];
  const ownerName = (id: string) => owners.find((owner) => owner.id === id)?.name ?? null;
  const peopleCount = selectedIds.length;
  const money = Currency.from(currency);
  const locked = disabled || amountsLocked;
  const normalizedQuery = query.trim().toLowerCase().replace(/^@/, "");
  const visibleFriends = normalizedQuery
    ? friends.filter(
        (friend) =>
          selectedIds.includes(friend.id) ||
          (friend.display_name ?? "").toLowerCase().includes(normalizedQuery) ||
          (friend.username ?? "").toLowerCase().includes(normalizedQuery),
      )
    : friends;
  const centsFor = (id: string) =>
    preview.friends.find((item) => item.id === id)?.cents ?? 0;
  const showPayer = !isDebt && payerConsumes;

  const emptyIds = [
    ...(showPayer && !payerAmount.trim() ? ["payer"] : []),
    ...selected
      .filter((friend) => !(friendAmounts[friend.id] ?? "").trim())
      .map((friend) => friend.id),
  ];

  function spreadRemainder() {
    const shares = distributeRemainder(preview.remainingCents, emptyIds.length);
    emptyIds.forEach((id, index) => {
      const value = String(fromCents(shares[index] ?? 0));
      if (id === "payer") onPayerAmount(value);
      else onFriendAmount(id, value);
    });
  }

  const remainingMoney = formatMoneyAmount(
    fromCents(Math.abs(preview.remainingCents)),
    currency,
  );
  const remainingPercent = `${String(Math.abs(preview.remainingBasisPoints) / 100).replace(".", ",")} %`;

  const sheetTitle = isDebt
    ? "¿Quién te debe?"
    : hasTotal
      ? `Dividir ${formatMoneyAmount(total, currency)}`
      : "Dividir con amigos";
  const sheetDescription = isDebt
    ? "Todo el monto queda como deuda a tu favor."
    : "En tus movimientos queda solo tu parte.";

  function addTypedGuests(text: string) {
    if (!onAddGuests) return;
    const names = parseGuestNames(
      text,
      guests.map((guest) => guest.name),
    );
    if (names.length > 0) onAddGuests(names);
    setGuestName("");
  }

  const footer = (
    <div className="flex flex-col gap-1">
      <Button type="button" size="lg" onClick={onClose} className="w-full">
        {selected.length > 0 && hasTotal && preview.owedCents > 0
          ? `Listo · ${selected.length === 1 ? "te debe" : "te deben"} ${owedLabel}`
          : "Listo"}
      </Button>
      {onRemove ? (
        <Button
          type="button"
          variant="ghost"
          onClick={onRemove}
          disabled={disabled}
          className="w-full"
        >
          Quitar división
        </Button>
      ) : null}
    </div>
  );

  return (
    <BottomSheet
      open={open}
      title={sheetTitle}
      description={sheetDescription}
      onClose={onClose}
      footer={footer}
    >
      <div className="flex flex-col gap-5 pb-2">
        {amountsLocked ? (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-pretty text-muted-foreground">
            {amountsLockedReason ??
              "Ya hay un pago confirmado. Puedes cambiar la categoría y la nota, no el reparto."}
          </p>
        ) : null}

        {onItemized && !isDebt ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onItemized();
            }}
            disabled={disabled}
            className="glass flex min-h-16 w-full items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 text-left shadow-card transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60"
          >
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-foreground text-background"
            >
              <ReceiptIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9375rem] font-semibold text-foreground">
                Dividir por productos
              </span>
              <span className="block text-sm text-muted-foreground">
                Cada uno paga lo que consumió, con propina.
              </span>
            </span>
            <Chevron />
          </button>
        ) : null}

        {friends.length === 0 ? (
          <p className="text-sm text-pretty text-muted-foreground">
            Todavía no tienes amigos aceptados.{" "}
            <Link
              href="/friends/requests"
              className="rounded-sm font-semibold text-foreground underline focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Agrégalos por su @username
            </Link>
            {onAddGuests
              ? " o suma a alguien sin Kibo con su nombre."
              : " para dividir un gasto."}
          </p>
        ) : (
          <section aria-labelledby="split-people" className="flex flex-col gap-3">
            <h3 id="split-people" className="text-sm font-semibold text-foreground">
              {isDebt ? "Elige a la persona" : "¿Quiénes consumieron?"}
            </h3>
            {friends.length > 3 ? (
              <input
                type="search"
                autoComplete="off"
                aria-label="Buscar amigo"
                placeholder="Buscar amigo o @usuario"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="glass h-11 w-full rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary/40"
              />
            ) : null}
            <div
              role="group"
              aria-label="Personas en el reparto"
              className="flex flex-wrap gap-2"
            >
              {isDebt ? null : (
                <PersonChip
                  selected={payerConsumes}
                  disabled={locked}
                  onToggle={() => onPayerConsumesChange(!payerConsumes)}
                  avatar={<YouAvatar />}
                >
                  Tú
                </PersonChip>
              )}
              {visibleFriends.map((friend) => {
                const name = friendName(friend);
                return (
                  <PersonChip
                    key={friend.id}
                    selected={selectedIds.includes(friend.id)}
                    disabled={locked}
                    onToggle={() => onToggleFriend(friend.id)}
                    avatar={
                      <ProfileAvatar avatarUrl={friend.avatar_url} name={name} size={28} />
                    }
                  >
                    {shortName(name)}
                  </PersonChip>
                );
              })}
              {visibleFriends.length === 0 ? (
                <p className="px-1 py-2 text-sm text-muted-foreground">
                  No encontramos a nadie con ese nombre.
                </p>
              ) : null}
            </div>
          </section>
        )}

        {canAddGuests || adultGuests.length > 0 ? (
          <section aria-labelledby="split-guests" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 id="split-guests" className="text-sm font-semibold text-foreground">
                Sin Kibo
              </h3>
              <span className="text-xs text-muted-foreground">{peopleCount} de 30</span>
            </div>
            {adultGuests.length > 0 ? (
              <ul aria-label="Invitados sin cuenta" className="flex flex-wrap gap-2">
                {adultGuests.map((guest) => (
                  <li key={guest.id} className="max-w-full">
                    <button
                      type="button"
                      onClick={() => onRemoveGuest?.(guest.id)}
                      disabled={disabled || amountsLocked || !onRemoveGuest}
                      aria-label={`Quitar a ${guest.name}`}
                      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-transparent bg-primary py-1.5 pr-3 pl-1.5 text-sm font-semibold text-primary-foreground shadow-card transition-transform duration-200 active:scale-95 disabled:opacity-60"
                    >
                      <span aria-hidden className="shrink-0">
                        <ProfileAvatar avatarUrl={null} name={guest.name} size={28} />
                      </span>
                      <span className="truncate">{guest.name}</span>
                      {amountsLocked ? null : <CloseIcon />}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {canAddGuests ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  autoComplete="off"
                  enterKeyHint="done"
                  aria-label="Nombre de alguien sin Kibo"
                  placeholder="Escribe un nombre"
                  maxLength={400}
                  value={guestName}
                  disabled={disabled || peopleCount >= 30}
                  onChange={(event) => setGuestName(event.target.value)}
                  onKeyDown={(event) => {
                    // El formulario del gasto envuelve la hoja: Enter no lo envía.
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addTypedGuests(guestName);
                    }
                  }}
                  onPaste={(event) => {
                    const text = event.clipboardData.getData("text");
                    if (/[\n,;]/.test(text)) {
                      event.preventDefault();
                      addTypedGuests(text);
                    }
                  }}
                  className="glass h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary/40 disabled:opacity-60"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => addTypedGuests(guestName)}
                  disabled={disabled || !guestName.trim() || peopleCount >= 30}
                >
                  Agregar
                </Button>
              </div>
            ) : null}
            {canAddGuests ? (
              <p className="text-xs text-pretty text-muted-foreground">
                No necesitan cuenta. Puedes pegar una lista de nombres. Al guardar, te damos un
                link para cada uno con lo que te debe.
              </p>
            ) : null}
          </section>
        ) : null}

        {canAddKids || kids.length > 0 ? (
          <DependentsSection
            kids={kids}
            owners={owners}
            onAdd={(name) => onAddDependent?.(name)}
            onRemove={(id) => onRemoveGuest?.(id)}
            onOwnerChange={(kidId, ownerId) => onDependentOwnerChange?.(kidId, ownerId)}
            full={peopleCount >= 30}
            disabled={disabled || amountsLocked || !onAddDependent}
          />
        ) : null}

        {friends.length > 0 || guests.length > 0 ? (
          <Segmented
            label="Tipo de reparto"
            value={mode}
            disabled={locked || selected.length === 0}
            onChange={onModeChange}
            options={[
              { value: "equal", label: "Iguales" },
              { value: "percent", label: "Porcentaje" },
              { value: "custom", label: "Montos" },
            ]}
          />
        ) : null}

        {selected.length > 0 ? (
          <ul
            aria-live="polite"
            className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card"
          >
            {showPayer ? (
              <ShareRow
                avatar={<YouAvatar size={32} />}
                label="Tu parte"
                amount={
                  hasTotal ? formatMoneyAmount(fromCents(preview.payerCents), currency) : null
                }
                control={
                  mode === "percent" ? (
                    <PercentInput
                      id="split-payer-percent"
                      label="Tu porcentaje"
                      value={payerPercent}
                      disabled={locked}
                      onChange={onPayerPercent}
                    />
                  ) : mode === "custom" ? (
                    <MoneyInput
                      id="split-payer-amount"
                      label="Tu parte"
                      money={money}
                      value={payerAmount}
                      disabled={locked}
                      onChange={onPayerAmount}
                    />
                  ) : null
                }
              />
            ) : null}
            {selected.map((friend) => {
              const name = friendName(friend);
              const owner = kidOwner.get(friend.id);
              return (
                <ShareRow
                  key={friend.id}
                  avatar={<ProfileAvatar avatarUrl={friend.avatar_url} name={name} size={32} />}
                  label={
                    owner
                      ? `${shortName(name)} · ${responsibleLabel(ownerName(owner), owner === "me")}`
                      : `${shortName(name)} te debe`
                  }
                  owed={!owner}
                  amount={
                    hasTotal
                      ? formatMoneyAmount(fromCents(centsFor(friend.id)), currency)
                      : null
                  }
                  control={
                    mode === "percent" ? (
                      <PercentInput
                        id={`split-percent-${friend.id}`}
                        label={`Porcentaje de ${name}`}
                        value={friendPercents[friend.id] ?? ""}
                        disabled={locked}
                        onChange={(value) => onFriendPercent(friend.id, value)}
                      />
                    ) : mode === "custom" ? (
                      <MoneyInput
                        id={`split-amount-${friend.id}`}
                        label={`Parte de ${name}`}
                        money={money}
                        value={friendAmounts[friend.id] ?? ""}
                        disabled={locked}
                        onChange={(value) => onFriendAmount(friend.id, value)}
                      />
                    ) : null
                  }
                />
              );
            })}
          </ul>
        ) : null}

        <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
          {selected.length > 0 && !hasTotal ? (
            <p className="text-sm text-muted-foreground">
              Escribe el monto para ver el reparto.
            </p>
          ) : null}
          {mode === "percent" && selected.length > 0 && preview.remainingBasisPoints !== 0 ? (
            <p
              className={
                preview.remainingBasisPoints > 0
                  ? "text-sm text-muted-foreground"
                  : "text-sm text-expense"
              }
            >
              {preview.remainingBasisPoints > 0
                ? `Faltan ${remainingPercent} para llegar a 100 %`
                : `Te pasaste por ${remainingPercent}`}
            </p>
          ) : null}
          {mode === "custom" && hasTotal && selected.length > 0 && preview.remainingCents !== 0 ? (
            <p
              className={
                preview.remainingCents > 0 ? "text-sm text-muted-foreground" : "text-sm text-expense"
              }
            >
              {preview.remainingCents > 0
                ? `Faltan ${remainingMoney}`
                : `Te pasaste por ${remainingMoney}`}
            </p>
          ) : null}
          {mode === "custom" && hasTotal && preview.remainingCents > 0 && emptyIds.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={spreadRemainder}
              disabled={locked}
              className="w-full"
            >
              Repartir el resto
            </Button>
          ) : null}
          {mode === "equal" &&
          hasTotal &&
          selected.length > 0 &&
          !payerConsumes &&
          !isDebt &&
          preview.payerCents > 0 ? (
            <p className="text-sm text-pretty text-muted-foreground">
              Los centavos que sobran (
              {formatMoneyAmount(fromCents(preview.payerCents), currency)}) quedan en tu gasto.
            </p>
          ) : null}
          {error ? <p className="text-sm text-expense">{error}</p> : null}
        </div>
      </div>
    </BottomSheet>
  );
}

function PersonChip({
  selected,
  disabled,
  onToggle,
  avatar,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
  avatar: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-sm font-semibold transition-[transform,background-color,border-color,color] duration-200 active:scale-95 disabled:opacity-60 ${
        selected
          ? "border-transparent bg-primary text-primary-foreground shadow-card"
          : "border-border bg-surface-muted text-foreground hover:bg-surface"
      }`}
    >
      <span aria-hidden className="shrink-0">
        {avatar}
      </span>
      <span className="truncate">{children}</span>
      {selected ? <CheckIcon /> : null}
    </button>
  );
}

function ShareRow({
  avatar,
  label,
  amount,
  control,
  owed = false,
}: {
  avatar: ReactNode;
  label: string;
  amount: string | null;
  control: ReactNode;
  owed?: boolean;
}) {
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <span aria-hidden className="shrink-0">
        {avatar}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
        {control && amount ? (
          <span
            className={`block truncate text-sm tabular-nums ${
              owed ? "text-income" : "text-muted-foreground"
            }`}
          >
            {amount}
          </span>
        ) : null}
      </span>
      {control ?? (
        <span
          className={`shrink-0 text-sm font-semibold tabular-nums ${
            owed ? "text-income" : "text-foreground"
          }`}
        >
          {amount ?? "—"}
        </span>
      )}
    </li>
  );
}

function PercentInput({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(sanitizePercentInput(event.target.value))}
        placeholder="0"
        className="h-11 w-20 rounded-2xl border border-border bg-surface px-3 text-right text-base tabular-nums text-foreground focus-visible:border-primary/40 disabled:opacity-60"
      />
      <span aria-hidden className="text-sm font-semibold text-muted-foreground">
        %
      </span>
    </span>
  );
}

function MoneyInput({
  id,
  label,
  money,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  money: Currency;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <AmountInput
      id={id}
      name={id}
      aria-label={label}
      autoComplete="off"
      currency={money}
      value={value}
      disabled={disabled}
      onValueChange={onChange}
      className="h-11 w-32 shrink-0 rounded-2xl border border-border bg-surface px-3 text-right text-base tabular-nums"
    />
  );
}

function AvatarStack({ friends }: { friends: FriendProfile[] }) {
  const shown = friends.slice(0, 3);
  return (
    <span aria-hidden className="flex shrink-0 items-center">
      {shown.map((friend, index) => (
        <span
          key={friend.id}
          className={`rounded-full ring-2 ring-surface ${index > 0 ? "-ml-3" : ""}`}
        >
          <ProfileAvatar avatarUrl={friend.avatar_url} name={friendName(friend)} size={36} />
        </span>
      ))}
    </span>
  );
}

function YouAvatar({ size = 28 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="inline-flex items-center justify-center rounded-full bg-foreground font-display font-bold text-background"
    >
      Tú
    </span>
  );
}

function ReceiptIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.4c1.8.8 3 2.7 3 5.6" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-4 w-4 shrink-0 text-muted-foreground"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-4 w-4 shrink-0"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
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
      aria-hidden
      className="h-4 w-4 shrink-0"
    >
      <path d="M5 12l5 5L19 7" />
    </svg>
  );
}
