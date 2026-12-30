import { KiboLogo } from "@/components/ui/KiboLogo";
import type { CurrencyCode } from "@/core/domain/value-objects";
import type {
  BreakdownPerson,
  ExpenseBreakdown,
} from "@/features/splits/domain/expenseBreakdown";
import { fromCents } from "@/features/splits/domain/splitAmount";
import { formatMoneyAmount } from "@/features/transactions/components/formatters";

type ExpenseBreakdownCardProps = {
  breakdown: ExpenseBreakdown;
  title: string;
  dateLabel: string;
  payerName: string;
  currency: CurrencyCode;
};

/**
 * "Quién consumió qué": el resumen de todo el gasto en una sola tarjeta,
 * pensada para sacarle una captura y mandarla al grupo. Solo la ve quien pagó.
 */
export function ExpenseBreakdownCard({
  breakdown,
  title,
  dateLabel,
  payerName,
  currency,
}: ExpenseBreakdownCardProps) {
  const money = (cents: number) => formatMoneyAmount(fromCents(cents), currency);
  const count = breakdown.people.length;
  const subtitle = [
    count === 1 ? "1 persona" : `${count} personas`,
    breakdown.mode === "equal" ? "Partes iguales" : null,
    breakdown.mode === "amounts" ? "Por montos" : null,
    `Pagó ${payerName}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const adjustmentsLabel = breakdown.adjustmentsLabel ?? "Ajustes";

  return (
    <section aria-labelledby="breakdown-title" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="breakdown-title" className="text-[0.9375rem] font-semibold text-foreground">
          Quién consumió qué
        </h2>
        <span className="text-sm text-muted-foreground">Sácale una captura</span>
      </div>

      <div className="glass flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <KiboLogo className="h-5" />
          <span className="text-sm text-muted-foreground">{dateLabel}</span>
        </div>

        <div className="flex flex-col gap-0.5">
          <p className="font-display text-2xl font-extrabold text-pretty text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-muted px-4 py-3">
          <span className="flex min-w-0 flex-col">
            <span className="text-sm text-muted-foreground">Total de la cuenta</span>
            {breakdown.adjustmentsTotalCents !== 0 ? (
              <span className="text-xs text-muted-foreground">
                Incluye {adjustmentsLabel.toLowerCase()} ({money(breakdown.adjustmentsTotalCents)})
              </span>
            ) : null}
          </span>
          <span className="font-display text-2xl font-extrabold whitespace-nowrap tabular-nums text-foreground">
            {money(breakdown.totalCents)}
          </span>
        </div>

        <ul className="flex flex-col divide-y divide-track">
          {breakdown.people.map((person) => (
            <PersonBlock
              key={person.key}
              person={person}
              money={money}
              adjustmentsLabel={adjustmentsLabel}
            />
          ))}
        </ul>

        <p className="text-center text-xs text-muted-foreground">Hecho con Kibo</p>
      </div>
    </section>
  );
}

function PersonBlock({
  person,
  money,
  adjustmentsLabel,
}: {
  person: BreakdownPerson;
  money: (cents: number) => string;
  adjustmentsLabel: string;
}) {
  const chip = chipFor(person);
  const dependents =
    person.dependentNames.length > 0
      ? `Paga ${money(person.paysCents)} con ${joinNames(person.dependentNames)}`
      : null;
  return (
    <li className="flex flex-col gap-1 py-3 first:pt-1 last:pb-1">
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-[0.9375rem] font-semibold text-foreground">
          {person.name}
        </span>
        {chip ? (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
              chip.paid ? "bg-income/15 text-income" : "bg-surface-muted text-muted-foreground"
            }`}
          >
            {chip.label}
          </span>
        ) : null}
        <span className="ml-auto font-display text-lg font-extrabold whitespace-nowrap tabular-nums text-foreground">
          {money(person.totalCents)}
        </span>
      </div>
      {dependents ? <p className="text-xs text-muted-foreground">{dependents}</p> : null}
      {person.lines.map((line, index) => (
        <div
          key={`${line.label}-${index}`}
          className="flex justify-between gap-3 text-sm text-muted-foreground"
        >
          <span className="min-w-0 text-pretty">{line.label}</span>
          <span className="whitespace-nowrap tabular-nums">{money(line.amountCents)}</span>
        </div>
      ))}
      {person.lines.length > 0 && person.adjustmentsCents !== 0 ? (
        <div className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>{adjustmentsLabel}</span>
          <span className="whitespace-nowrap tabular-nums">{money(person.adjustmentsCents)}</span>
        </div>
      ) : null}
    </li>
  );
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

function chipFor(person: BreakdownPerson): { label: string; paid: boolean } | null {
  if (person.role === "payer") return { label: "Pagó", paid: true };
  if (person.role === "child") {
    return person.responsibleName
      ? { label: `A cargo de ${person.responsibleName}`, paid: false }
      : { label: "Niño", paid: false };
  }
  switch (person.guestStatus) {
    case "pending":
      return { label: "Por pagar", paid: false };
    case "reported_paid":
      return { label: "Dice que pagó", paid: false };
    case "paid":
      return { label: "Pagado", paid: true };
    default:
      return null;
  }
}
