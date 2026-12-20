"use client";

import { useMemo, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Currency, type CurrencyCode } from "@/core/domain/value-objects";
import { friendName } from "@/features/friends/components/FriendRow";
import type { FriendProfile } from "@/features/friends/domain/models/Friendship";
import { ProfileAvatar } from "@/features/profile/components/ProfileAvatar";
import type { ItemizedDraft } from "@/features/splits/domain/itemizedPayload";
import { computeItemizedSplit, lineTotalCents } from "@/features/splits/domain/itemizedSplit";
import { fromCents, toCents } from "@/features/splits/domain/splitAmount";
import { shortName } from "@/features/splits/domain/splitCopy";
import {
  countsUnits,
  PAYER_ID,
  toItemizedDraft,
  unitsClaimed,
  type ClaimMap,
  type TicketLineInput,
  type TipChoice,
} from "@/features/splits/domain/ticketDraft";
import { AmountInput } from "@/features/transactions/components/AmountInput";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type Step = "items" | "people" | "assign" | "tip";

type LineForm = {
  id: string;
  name: string;
  quantity: string;
  unitPrice: string;
};

export type TicketSplitState = {
  lines: LineForm[];
  friendIds: string[];
  claims: ClaimMap;
  tip: TipChoice;
};

type TicketSplitSheetProps = {
  open: boolean;
  onClose: () => void;
  friends: FriendProfile[];
  currency: CurrencyCode;
  /** Lo que ya se cargó, para volver a editar. */
  initial: TicketSplitState | null;
  onDone: (draft: ItemizedDraft, totalCents: number, state: TicketSplitState) => void;
};

let nextLineId = 0;
function newLine(): LineForm {
  nextLineId += 1;
  return { id: `l${Date.now().toString(36)}${nextLineId}`, name: "", quantity: "1", unitPrice: "" };
}

function parseQuantity(raw: string): number {
  const value = Number(raw.replace(",", "."));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 1000) / 1000 : 0;
}

function toInputs(lines: LineForm[]): TicketLineInput[] {
  return lines
    .map((line) => ({
      id: line.id,
      name: line.name.trim(),
      quantity: parseQuantity(line.quantity),
      unitPriceCents: toCents(Number(line.unitPrice || 0)),
      source: "manual" as const,
    }))
    .filter((line) => line.name && line.quantity > 0 && lineTotalCents(line.quantity, line.unitPriceCents) > 0);
}

const STEPS: Step[] = ["items", "people", "assign", "tip"];
const STEP_TITLES: Record<Step, string> = {
  items: "Productos del ticket",
  people: "¿Quiénes estaban?",
  assign: "¿Qué pidió cada uno?",
  tip: "¿Dejaron propina?",
};

/**
 * Reparto por productos (KIBO-116/117): cargas el ticket, eliges quiénes
 * estaban, asignas lo de cada uno y la propina. Devuelve el borrador listo
 * para guardar con el gasto.
 */
export function TicketSplitSheet({
  open,
  onClose,
  friends,
  currency,
  initial,
  onDone,
}: TicketSplitSheetProps) {
  const money = Currency.from(currency);
  const [step, setStep] = useState<Step>("items");
  const [lines, setLines] = useState<LineForm[]>(() => initial?.lines ?? [newLine()]);
  const [friendIds, setFriendIds] = useState<string[]>(() => initial?.friendIds ?? []);
  const [claims, setClaims] = useState<ClaimMap>(() => initial?.claims ?? {});
  const [tip, setTip] = useState<TipChoice>(
    () => initial?.tip ?? { kind: "percent", basisPoints: 1000, split: "proportional" },
  );
  const [fixedTip, setFixedTip] = useState(() =>
    initial?.tip.kind === "fixed" ? String(fromCents(initial.tip.cents)) : "",
  );
  const [person, setPerson] = useState<string>(PAYER_ID);
  const [query, setQuery] = useState("");

  const inputs = useMemo(() => toInputs(lines), [lines]);
  const subtotalCents = inputs.reduce(
    (acc, line) => acc + lineTotalCents(line.quantity, line.unitPriceCents),
    0,
  );
  const people = [PAYER_ID, ...friendIds];
  const draft = toItemizedDraft({ lines: inputs, claims, friendIds, tip });
  const result = friendIds.length > 0 && inputs.length > 0 ? computeItemizedSplit(draft) : null;
  const breakdown = result?.success ? result.data : null;
  const fmt = (cents: number) => formatMoneyAmount(fromCents(cents), currency);

  const friendById = new Map(friends.map((friend) => [friend.id, friend]));
  const nameOf = (id: string) => {
    if (id === PAYER_ID) return "Tú";
    const friend = friendById.get(id);
    return friend ? shortName(friendName(friend)) : "Alguien";
  };
  const avatarOf = (id: string, size: number) => {
    if (id === PAYER_ID) return <YouAvatar size={size} />;
    const friend = friendById.get(id);
    return friend ? (
      <ProfileAvatar avatarUrl={friend.avatar_url} name={friendName(friend)} size={size} />
    ) : null;
  };

  const unassigned = inputs.filter((line) => unitsClaimed(claims[line.id]) === 0);
  const unassignedCents = unassigned.reduce(
    (acc, line) => acc + lineTotalCents(line.quantity, line.unitPriceCents),
    0,
  );

  function updateLine(id: string, patch: Partial<LineForm>) {
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((line) => line.id !== id) : [newLine()]));
    setClaims((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function toggleFriend(id: string) {
    if (friendIds.includes(id)) {
      setFriendIds(friendIds.filter((item) => item !== id));
      const next: ClaimMap = {};
      for (const [lineId, owners] of Object.entries(claims)) {
        const rest = { ...owners };
        delete rest[id];
        next[lineId] = rest;
      }
      setClaims(next);
      if (person === id) setPerson(PAYER_ID);
      return;
    }
    if (friendIds.length < 29) setFriendIds([...friendIds, id]);
  }

  function setUnits(lineId: string, who: string, units: number) {
    setClaims((prev) => {
      const owners = { ...(prev[lineId] ?? {}) };
      if (units <= 0) delete owners[who];
      else owners[who] = units;
      return { ...prev, [lineId]: owners };
    });
  }

  function shareWithEveryone(lineId: string) {
    setClaims((prev) => ({ ...prev, [lineId]: {} }));
  }

  function goTo(next: Step) {
    setStep(next);
  }

  function finish() {
    if (!breakdown) return;
    const state: TicketSplitState = { lines, friendIds, claims, tip };
    onDone(draft, breakdown.totalCents, state);
  }

  const stepIndex = STEPS.indexOf(step);
  const description = `Paso ${stepIndex + 1} de ${STEPS.length}`;

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === "items") {
    body = (
      <div className="flex flex-col gap-3 pb-2">
        <ul className="flex flex-col gap-3">
          {lines.map((line, index) => {
            const quantity = parseQuantity(line.quantity);
            const total = lineTotalCents(quantity, toCents(Number(line.unitPrice || 0)));
            return (
              <li
                key={line.id}
                className="glass flex flex-col gap-2 rounded-card border border-border bg-surface p-3 shadow-card"
              >
                <div className="flex items-center gap-2">
                  <input
                    aria-label={`Producto ${index + 1}`}
                    placeholder="Producto"
                    maxLength={80}
                    value={line.name}
                    onChange={(event) => updateLine(line.id, { name: event.target.value })}
                    className="h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    aria-label={`Quitar ${line.name || `producto ${index + 1}`}`}
                    onClick={() => removeLine(line.id)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-muted"
                  >
                    <CloseIcon />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    aria-label={`Cantidad de ${line.name || `producto ${index + 1}`}`}
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) =>
                      updateLine(line.id, { quantity: event.target.value.replace(/[^\d.,]/g, "").slice(0, 7) })
                    }
                    className="h-11 w-16 shrink-0 rounded-2xl border border-border bg-surface px-3 text-center text-base tabular-nums"
                  />
                  <span aria-hidden className="text-muted-foreground">
                    ×
                  </span>
                  <AmountInput
                    aria-label={`Precio de ${line.name || `producto ${index + 1}`}`}
                    autoComplete="off"
                    placeholder="Precio"
                    currency={money}
                    value={line.unitPrice}
                    onValueChange={(unitPrice) => updateLine(line.id, { unitPrice })}
                    className="h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-3 text-right text-base tabular-nums"
                  />
                  <span className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums">
                    {total > 0 ? fmt(total) : "—"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setLines((prev) => (prev.length >= 100 ? prev : [...prev, newLine()]))}
          className="self-start"
        >
          + Agregar producto
        </Button>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            {inputs.length} {inputs.length === 1 ? "producto" : "productos"}
          </span>
          <span className="font-semibold tabular-nums">{fmt(subtotalCents)}</span>
        </p>
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={inputs.length === 0}
          onClick={() => goTo("people")}
        >
          Seguir: quiénes estaban
        </Button>
      </div>
    );
  } else if (step === "people") {
    const normalized = query.trim().toLowerCase().replace(/^@/, "");
    const visible = normalized
      ? friends.filter(
          (friend) =>
            friendIds.includes(friend.id) ||
            (friend.display_name ?? "").toLowerCase().includes(normalized) ||
            (friend.username ?? "").toLowerCase().includes(normalized),
        )
      : friends;
    body = (
      <div className="flex flex-col gap-3 pb-2">
        {friends.length > 3 ? (
          <input
            type="search"
            autoComplete="off"
            aria-label="Buscar amigo"
            placeholder="Buscar amigo o @usuario"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="glass h-11 w-full rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground"
          />
        ) : null}
        <div role="group" aria-label="Personas en el reparto" className="flex flex-wrap gap-2">
          <Chip selected disabled avatar={<YouAvatar size={28} />}>
            Tú pagaste
          </Chip>
          {visible.map((friend) => (
            <Chip
              key={friend.id}
              selected={friendIds.includes(friend.id)}
              onToggle={() => toggleFriend(friend.id)}
              avatar={
                <ProfileAvatar avatarUrl={friend.avatar_url} name={friendName(friend)} size={28} />
              }
            >
              {shortName(friendName(friend))}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-pretty text-muted-foreground">
          Por ahora solo con amigos de Kibo. Pronto vas a poder sumar invitados sin cuenta.
        </p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          {people.length} {people.length === 1 ? "persona" : "personas"} · hasta 30
        </p>
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={friendIds.length === 0}
          onClick={() => goTo("assign")}
        >
          Seguir: asignar
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => goTo("items")}>
          Volver a los productos
        </Button>
      </div>
    );
  } else if (step === "assign") {
    body = (
      <div className="flex flex-col gap-3 pb-2">
        <div role="radiogroup" aria-label="Persona" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {people.map((id) => {
            const active = id === person;
            const consumed = breakdown?.participants.find((p) => p.participantId === id)?.consumedCents ?? 0;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPerson(id)}
                className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-2xl py-1"
              >
                <span
                  className={`rounded-full ${active ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                >
                  {avatarOf(id, 40)}
                </span>
                <span className={`max-w-full truncate text-xs ${active ? "font-bold" : "font-semibold"}`}>
                  {nameOf(id)}
                </span>
                <span className="text-[0.6875rem] tabular-nums text-muted-foreground">{fmt(consumed)}</span>
              </button>
            );
          })}
        </div>
        <h3 className="text-sm font-semibold">Lo de {person === PAYER_ID ? "ti" : nameOf(person)}</h3>
        <ul className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
          {inputs.map((line) => {
            const owners = claims[line.id] ?? {};
            const mine = owners[person] ?? 0;
            const total = lineTotalCents(line.quantity, line.unitPriceCents);
            const others = Object.entries(owners)
              .filter(([id, units]) => id !== person && units > 0)
              .map(([id]) => nameOf(id));
            const claimed = unitsClaimed(owners);
            const hint =
              claimed === 0
                ? "Entre todos"
                : countsUnits(line.quantity)
                  ? `Quedan ${Math.max(line.quantity - claimed, 0)} de ${line.quantity}`
                  : others.length > 0
                    ? `También ${others.join(", ")}`
                    : "Solo esta persona";
            return (
              <li key={line.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                {countsUnits(line.quantity) ? null : (
                  <input
                    type="checkbox"
                    aria-label={`${line.name} para ${nameOf(person)}`}
                    checked={mine > 0}
                    onChange={(event) => setUnits(line.id, person, event.target.checked ? 1 : 0)}
                    className="h-6 w-6 shrink-0 accent-foreground"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold">{line.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {fmt(total)} · {hint}
                  </span>
                </span>
                {countsUnits(line.quantity) ? (
                  <Stepper
                    label={line.name}
                    value={mine}
                    max={line.quantity - claimed + mine}
                    onChange={(units) => setUnits(line.id, person, units)}
                  />
                ) : null}
                {claimed > 0 ? (
                  <button
                    type="button"
                    onClick={() => shareWithEveryone(line.id)}
                    className="shrink-0 rounded-full px-2 py-2 text-xs font-semibold text-muted-foreground underline"
                  >
                    Entre todos
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        {unassigned.length > 0 ? (
          <p className="flex justify-between rounded-2xl bg-surface-muted px-4 py-2.5 text-sm">
            <span>
              Sin asignar: {unassigned.length} {unassigned.length === 1 ? "producto" : "productos"}
            </span>
            <span className="font-semibold tabular-nums">{fmt(unassignedCents)}</span>
          </p>
        ) : null}
        {unassigned.length > 0 ? (
          <p className="text-center text-xs text-muted-foreground">
            Lo que nadie tenga se reparte entre todos.
          </p>
        ) : null}
        <Button type="button" size="lg" className="w-full" onClick={() => goTo("tip")}>
          Seguir: propina
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => goTo("people")}>
          Volver a las personas
        </Button>
      </div>
    );
  } else {
    const preset: "none" | "10" | "15" | "fixed" =
      tip.kind === "none" ? "none" : tip.kind === "fixed" ? "fixed" : tip.basisPoints === 1500 ? "15" : "10";
    const split: "proportional" | "equal" = tip.kind === "none" ? "proportional" : tip.split;
    const tipCents = breakdown?.adjustmentsCents.find((a) => a.id === "tip")?.amountCents ?? 0;
    body = (
      <div className="flex flex-col gap-3 pb-2">
        <Segmented
          label="Propina"
          value={preset}
          onChange={(value) => {
            if (value === "none") setTip({ kind: "none" });
            else if (value === "fixed")
              setTip({ kind: "fixed", cents: toCents(Number(fixedTip || 0)), split });
            else setTip({ kind: "percent", basisPoints: value === "15" ? 1500 : 1000, split });
          }}
          options={[
            { value: "none", label: "Nada" },
            { value: "10", label: "10 %" },
            { value: "15", label: "15 %" },
            { value: "fixed", label: "Monto" },
          ]}
        />
        {tip.kind === "fixed" ? (
          <AmountInput
            aria-label="Monto de la propina"
            autoComplete="off"
            placeholder="Monto de la propina"
            currency={money}
            value={fixedTip}
            onValueChange={(value) => {
              setFixedTip(value);
              setTip({ kind: "fixed", cents: toCents(Number(value || 0)), split });
            }}
            className="h-11 w-full rounded-2xl border border-border bg-surface px-3 text-base tabular-nums"
          />
        ) : null}
        {tip.kind !== "none" ? (
          <Segmented
            label="Cómo se reparte la propina"
            value={split}
            onChange={(value) => {
              if (tip.kind !== "none") setTip({ ...tip, split: value });
            }}
            options={[
              { value: "proportional", label: "Según lo de cada uno" },
              { value: "equal", label: "Iguales" },
            ]}
          />
        ) : null}
        <h3 className="mt-1 text-sm font-semibold">Cada uno paga</h3>
        {result && !result.success ? (
          <p className="text-sm text-expense">{result.error}</p>
        ) : null}
        <ul className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
          {(breakdown?.participants ?? []).map((p) => (
            <li key={p.participantId} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <span aria-hidden className="shrink-0">
                {avatarOf(p.participantId, 32)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-semibold">{nameOf(p.participantId)}</span>
                <span className="block truncate text-xs tabular-nums text-muted-foreground">
                  {fmt(p.consumedCents)}
                  {p.adjustmentsCents !== 0 ? ` + ${fmt(p.adjustmentsCents)} propina` : ""}
                </span>
              </span>
              <span className="shrink-0 text-[0.9375rem] font-bold tabular-nums">{fmt(p.totalCents)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <p className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            Productos {fmt(subtotalCents)}
            {tipCents !== 0 ? ` + propina ${fmt(tipCents)}` : ""}
          </span>
          <span className="font-semibold tabular-nums">{fmt(breakdown?.totalCents ?? subtotalCents)}</span>
        </p>
        <Button type="button" size="lg" className="w-full" disabled={!breakdown} onClick={finish}>
          Usar este reparto
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => goTo("assign")}>
          Volver a asignar
        </Button>
      </div>
    );
  }

  return (
    <BottomSheet open={open} title={STEP_TITLES[step]} description={description} onClose={onClose} footer={footer}>
      {body}
    </BottomSheet>
  );
}

function Chip({
  selected,
  disabled = false,
  onToggle,
  avatar,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onToggle?: () => void;
  avatar: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-sm font-semibold transition-colors ${
        selected
          ? "border-transparent bg-primary text-primary-foreground shadow-card"
          : "border-border bg-surface-muted text-foreground hover:bg-surface"
      }`}
    >
      <span aria-hidden className="shrink-0">
        {avatar}
      </span>
      <span className="truncate">{children}</span>
    </button>
  );
}

function Stepper({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        aria-label={`Una menos de ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-lg font-semibold disabled:opacity-40"
      >
        −
      </button>
      <span aria-live="polite" className="w-6 text-center text-[0.9375rem] font-bold tabular-nums">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Una más de ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-lg font-semibold disabled:opacity-40"
      >
        +
      </button>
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

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
