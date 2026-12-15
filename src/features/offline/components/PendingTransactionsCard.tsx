"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  OUTBOX_CHANGED_EVENT,
  type OutboxItem,
  flushOutbox,
  listOutbox,
  notifyOutboxChanged,
  removeFromOutbox,
  retryOutboxItem,
} from "@/features/offline/outbox";
import {
  formatTransactionAmount,
  formatTransactionDate,
} from "@/features/transactions/components/formatters";

/** Movimientos guardados sin conexión que todavía no llegaron al servidor. */
export function PendingTransactionsCard({ userId }: { userId: string }) {
  const [items, setItems] = useState<OutboxItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const all = await listOutbox();
      if (!cancelled) setItems(all.filter((item) => item.userId === userId));
    }

    function onChange() {
      void load();
    }

    void load();
    window.addEventListener(OUTBOX_CHANGED_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(OUTBOX_CHANGED_EVENT, onChange);
    };
  }, [userId]);

  if (items.length === 0) return null;

  async function retry(item: OutboxItem) {
    await retryOutboxItem(item);
    notifyOutboxChanged();
    if (navigator.onLine) {
      await flushOutbox();
      notifyOutboxChanged();
    }
  }

  async function discard(item: OutboxItem) {
    await removeFromOutbox(item.id);
    notifyOutboxChanged();
  }

  const failed = items.some((item) => item.status === "failed");

  return (
    <Card as="section" className="flex flex-col gap-3 px-5 py-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-bold tracking-[-0.03em] text-foreground">
          Por subir
        </h2>
        <p className="text-sm text-muted-foreground">
          {failed
            ? "Algunos no se pudieron subir. Revísalos abajo."
            : "Los guardaste sin conexión. Se suben solos cuando vuelva la señal y todavía no cuentan en tu balance."}
        </p>
      </div>

      <ul className="-mx-2 flex flex-col">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-2 rounded-2xl px-2 py-2.5">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-lg"
              >
                {item.display.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {item.display.title}
                </p>
                <p
                  className={`mt-0.5 truncate text-xs ${item.status === "failed" ? "text-expense" : "text-muted-foreground"}`}
                >
                  {item.status === "failed"
                    ? item.error
                    : `${formatTransactionDate(item.values.date)} · Esperando conexión`}
                </p>
              </div>
              <span
                className={`shrink-0 text-sm font-semibold tabular-nums ${item.values.type === "INCOME" ? "text-income" : "text-foreground"}`}
              >
                {formatTransactionAmount(
                  item.values.amount,
                  item.values.currency,
                  item.values.type,
                )}
              </span>
            </div>
            {item.status === "failed" ? (
              <div className="flex gap-2 pl-[3.25rem]">
                <Button size="sm" variant="secondary" onClick={() => void retry(item)}>
                  Reintentar
                </Button>
                <Button size="sm" variant="destructive" onClick={() => void discard(item)}>
                  Descartar
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}
