"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { Card } from "@/components/ui/Card";
import { useBalanceVisibility } from "@/features/dashboard/hooks/useBalanceVisibility";
import {
  DASHBOARD_PERIODS,
  type DashboardPeriod,
} from "@/features/dashboard/types";
import {
  describeComparison,
  type ExpenseComparison,
} from "@/features/dashboard/utils/comparison";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";
import type { TransactionCurrency } from "@/features/transactions/types";

type BalanceHeroCardProps = {
  period: DashboardPeriod;
  currency: TransactionCurrency;
  periodLabel: string;
  balance: number;
  income: number;
  expense: number;
  comparison: ExpenseComparison | null;
};

type Filters = { period: DashboardPeriod; currency: TransactionCurrency };

const MASK = "••••••";
const CURRENCIES: TransactionCurrency[] = ["BOB", "USD"];

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {open ? (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a3 3 0 0 0 4.2 4.2" />
          <path d="M9.9 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.8 17.8 0 0 1-4.2 4.9" />
          <path d="M6.1 6.1C4 7.8 2.5 10 2 12s3.5 7 10 7a10.5 10.5 0 0 0 4.1-.8" />
        </>
      )}
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-hero-muted"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Chip con un `<select>` nativo: en el celular abre el selector del sistema. */
function FilterChip<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-8 cursor-pointer appearance-none rounded-full border border-hero-foreground/10 bg-hero-foreground/[0.06] pr-8 pl-3 text-xs font-semibold text-hero-foreground transition-colors hover:bg-hero-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-foreground"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronIcon />
    </label>
  );
}

export function BalanceHeroCard({
  period,
  currency,
  periodLabel,
  balance,
  income,
  expense,
  comparison,
}: BalanceHeroCardProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const { visible, toggle } = useBalanceVisibility();
  const [selected, setSelected] = useOptimistic(
    { period, currency } as Filters,
    (state, patch: Partial<Filters>) => ({ ...state, ...patch }),
  );

  function update(patch: Partial<Filters>) {
    const next = { ...selected, ...patch };
    const params = new URLSearchParams({
      period: next.period,
      currency: next.currency,
    });
    startTransition(() => {
      setSelected(patch);
      router.replace(`/?${params.toString()}`, { scroll: false });
    });
  }

  const title =
    period === "this_month" ? "Balance del mes" : `Balance · ${periodLabel}`;
  const amountClass =
    "mt-2 block font-display text-[2.75rem] leading-none font-extrabold tracking-[-0.045em] tabular-nums sm:text-6xl";

  return (
    <Card variant="hero" as="section" className="relative overflow-hidden px-6 py-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FilterChip
            label="Período"
            value={selected.period}
            options={DASHBOARD_PERIODS}
            onChange={(value) => update({ period: value })}
          />
          <FilterChip
            label="Moneda"
            value={selected.currency}
            options={CURRENCIES.map((value) => ({ value, label: value }))}
            onChange={(value) => update({ currency: value })}
          />
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={visible ? "Ocultar montos" : "Mostrar montos"}
          aria-pressed={!visible}
          className="-mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-hero-muted transition-colors hover:bg-hero-foreground/10 hover:text-hero-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-foreground"
        >
          <EyeIcon open={visible} />
        </button>
      </div>

      <h2 className="mt-5 text-sm font-medium text-hero-muted">{title}</h2>
      {visible ? (
        <AnimatedNumber value={balance} currency={currency} className={amountClass} />
      ) : (
        <span className={amountClass} aria-label="Balance oculto">
          {MASK}
        </span>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-hero-foreground/10 pt-4">
        <div>
          <dt className="text-xs font-medium text-hero-muted">Ingresos</dt>
          <dd className="mt-1 font-display text-lg font-bold tabular-nums text-income">
            {visible ? formatMoneyAmount(income, currency) : MASK}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-hero-muted">Gastos</dt>
          <dd className="mt-1 font-display text-lg font-bold tabular-nums text-expense">
            {visible ? formatMoneyAmount(expense, currency) : MASK}
          </dd>
        </div>
      </dl>

      {comparison ? (
        <p className="mt-4 text-sm text-hero-muted">
          {describeComparison(comparison)}
        </p>
      ) : null}
    </Card>
  );
}
