"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  getClaimSessionAction,
  setClaimMarksAction,
} from "@/features/splits/actions/claimSession.action";
import {
  unitsMarkedByOthers,
  unitsShareCents,
  type ClaimSessionItem,
  type ClaimSessionView,
} from "@/features/splits/domain/claimSession";
import { toCents, fromCents } from "@/features/splits/domain/splitAmount";
import { countsUnits } from "@/features/splits/domain/ticketDraft";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type ClaimItemsPanelProps = {
  token: string;
  initial: ClaimSessionView;
};

const STORAGE_PREFIX = "kibo-claim-person:";
const CHANGE_EVENT = "kibo-claim-person";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Página sin cuenta para marcar lo que pediste en un ticket (KIBO-183).
 * Cada persona guarda solo sus marcas; quien pagó las trae a su Kibo.
 */
export function ClaimItemsPanel({ token, initial }: ClaimItemsPanelProps) {
  const [view, setView] = useState(initial);
  const storageKey = STORAGE_PREFIX + token.slice(0, 12);
  // Recuerda en este teléfono quién eligiste, solo para este link.
  const readPerson = useCallback(() => window.localStorage.getItem(storageKey), [storageKey]);
  const storedPerson = useSyncExternalStore(subscribe, readPerson, () => null);
  const personId =
    storedPerson && view.people.some((item) => item.id === storedPerson) ? storedPerson : null;
  // null: todavía no tocó nada, se muestra lo que ya tenía guardado.
  const [edits, setEdits] = useState<Record<string, number> | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const payerName = view.people.find((person) => person.isPayer)?.name ?? "Quien pagó";
  const choices = view.people.filter((person) => !person.isPayer);
  const person = choices.find((item) => item.id === personId) ?? null;
  const open = view.status === "open";

  const mine = useMemo(() => {
    if (edits) return edits;
    const savedMarks: Record<string, number> = {};
    for (const item of view.items) {
      const mark = item.marks.find((entry) => entry.personId === personId);
      if (mark) savedMarks[item.id] = mark.weight;
    }
    return savedMarks;
  }, [edits, view.items, personId]);

  // Refresca cada tanto para ver lo que marcan los demás.
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(async () => {
      const result = await getClaimSessionAction(token);
      if (result.success && result.data) setView(result.data);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [open, token]);

  function choose(id: string | null) {
    setEdits(null);
    setSaved(false);
    setError(null);
    if (id) window.localStorage.setItem(storageKey, id);
    else window.localStorage.removeItem(storageKey);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  function setUnits(item: ClaimSessionItem, units: number) {
    setSaved(false);
    const next = { ...mine };
    if (units <= 0) delete next[item.id];
    else next[item.id] = units;
    setEdits(next);
  }

  const subtotalCents = useMemo(
    () =>
      view.items.reduce((sum, item) => {
        const units = mine[item.id] ?? 0;
        if (!units) return sum;
        if (countsUnits(item.quantity)) {
          return sum + unitsShareCents(item, units, unitsMarkedByOthers(item, personId ?? ""));
        }
        // Compartido: se divide entre quienes lo marcaron.
        const others = item.marks.filter((mark) => mark.personId !== personId).length;
        return sum + Math.round(toCents(item.lineTotal) / (others + 1));
      }, 0),
    [view.items, mine, personId],
  );

  function save() {
    if (!person) return;
    setError(null);
    startTransition(async () => {
      const result = await setClaimMarksAction(
        token,
        person.id,
        Object.entries(mine).map(([itemId, weight]) => ({ itemId, weight })),
      );
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (result.data) setView(result.data);
      setEdits(null);
      setSaved(true);
    });
  }

  const money = (amount: number) => formatMoneyAmount(amount, view.currency);
  const title = view.merchant?.trim() ? `${payerName} pagó ${view.merchant.trim()}` : `${payerName} pagó la cuenta`;

  if (!open) {
    return (
      <Card className="flex flex-col gap-1 px-5 py-5">
        <p className="text-[0.9375rem] font-semibold text-foreground">
          {view.status === "closed" ? "Este link ya se cerró" : "Este link venció"}
        </p>
        <p className="text-sm text-pretty text-muted-foreground">
          {view.status === "closed"
            ? `${payerName} ya guardó el gasto. Si algo no cuadra, escríbele.`
            : `Pídele a ${payerName} un link nuevo.`}
        </p>
      </Card>
    );
  }

  if (!person) {
    return (
      <section className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{title}</p>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-foreground">
            ¿Quién eres?
          </h1>
        </div>
        <ul className="flex flex-col gap-2">
          {choices.map((item) => (
            <li key={item.id}>
              <Button
                variant="secondary"
                size="lg"
                className="w-full justify-between"
                onClick={() => choose(item.id)}
              >
                <span className="truncate">{item.name}</span>
                {item.marked ? (
                  <span className="text-xs font-normal text-muted-foreground">Ya marcó</span>
                ) : null}
              </Button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-pretty text-muted-foreground">
          No necesitas cuenta. Si tu nombre no está, pídele a {payerName} que te sume.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-semibold text-muted-foreground">{title}</p>
        <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-pretty text-foreground">
          Hola {person.name}, marca lo que pediste
        </h1>
        <button
          type="button"
          onClick={() => choose(null)}
          className="mt-1 rounded-sm text-sm font-semibold text-foreground underline focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          No soy {person.name}
        </button>
      </div>

      <ul className="glass divide-y divide-track overflow-hidden rounded-card border border-border bg-surface shadow-card">
        {view.items.map((item) => {
          const units = mine[item.id] ?? 0;
          const counted = countsUnits(item.quantity);
          const othersUnits = unitsMarkedByOthers(item, person.id);
          const othersNames = item.marks
            .filter((mark) => mark.personId !== person.id)
            .map((mark) => view.people.find((who) => who.id === mark.personId)?.name)
            .filter(Boolean)
            .join(", ");
          const marked = othersUnits + units;
          const hint = counted
            ? marked > item.quantity
              ? `${item.quantity} en total · se comparte entre quienes marcaron`
              : `${money(item.unitPrice)} c/u · quedan ${item.quantity - marked} de ${item.quantity}`
            : othersNames
              ? `También ${othersNames}`
              : money(item.lineTotal);
          // Si ya marcaron todas, igual puedes sumarte: se comparte (2 jarras entre 3).
          const max = counted ? item.quantity : 1;
          return (
            <li key={item.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              {counted ? null : (
                <input
                  type="checkbox"
                  aria-label={item.name}
                  checked={units > 0}
                  onChange={(event) => setUnits(item, event.target.checked ? 1 : 0)}
                  className="h-6 w-6 shrink-0 accent-foreground"
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-semibold">{item.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{hint}</span>
              </span>
              {counted ? (
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Uno menos de ${item.name}`}
                    disabled={units <= 0}
                    onClick={() => setUnits(item, units - 1)}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-lg font-semibold disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="min-w-5 text-center font-semibold tabular-nums" aria-live="polite">
                    {units}
                  </span>
                  <button
                    type="button"
                    aria-label={`Uno más de ${item.name}`}
                    disabled={units >= max}
                    onClick={() => setUnits(item, units + 1)}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-lg font-semibold disabled:opacity-40"
                  >
                    +
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-pretty text-muted-foreground">
        Lo compartido se divide entre quienes lo marquen. {payerName} suma la propina, si hay, y
        te dice el total.
      </p>

      <div className="flex flex-col gap-2">
        <p className="flex items-baseline justify-between text-sm">
          <span>Lo tuyo, sin propina</span>
          <span className="font-display text-xl font-extrabold tabular-nums">
            {money(fromCents(subtotalCents))}
          </span>
        </p>
        <Button size="lg" className="w-full" onClick={save} loading={isPending}>
          Listo, esto es lo mío
        </Button>
        {saved ? (
          <p className="text-center text-sm text-income" role="status">
            Guardado. {payerName} ya lo ve. Puedes cambiarlo mientras el link siga abierto.
          </p>
        ) : null}
        {error ? <Alert>{error}</Alert> : null}
      </div>
    </section>
  );
}
