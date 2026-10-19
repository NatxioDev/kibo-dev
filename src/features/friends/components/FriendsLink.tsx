import Link from "next/link";

type FriendsLinkProps = {
  active?: boolean;
  /** True solo cuando la ruta actual es exactamente la de este enlace. */
  current?: boolean;
  requests?: number;
  unclassified?: number;
  disputes?: number;
  paymentsToConfirm?: number;
};

function countLabel(count: number, singular: string, plural: string): string | null {
  if (count <= 0) return null;
  return `${count} ${count === 1 ? singular : plural}`;
}

export function FriendsLink({
  active = false,
  current = false,
  requests = 0,
  unclassified = 0,
  disputes = 0,
  paymentsToConfirm = 0,
}: FriendsLinkProps) {
  const others = requests + unclassified + disputes;
  const total = others + paymentsToConfirm;
  // En la propia pantalla de pagos el badge sigue mostrando lo que falta,
  // porque es justo donde se está resolviendo.
  const showBadge = total > 0 && (!active || paymentsToConfirm > 0);
  const details = [
    countLabel(requests, "solicitud pendiente", "solicitudes pendientes"),
    countLabel(unclassified, "gasto por clasificar", "gastos por clasificar"),
    countLabel(disputes, "deuda en revisión", "deudas en revisión"),
    countLabel(paymentsToConfirm, "pago por confirmar", "pagos por confirmar"),
  ].filter((part): part is string => part != null);
  const label = showBadge ? `Amigos, ${details.join(", ")}` : "Amigos";

  const badgeClass =
    "absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-expense px-1 text-[0.6875rem] leading-none font-bold text-white tabular-nums ring-2 ring-background";

  return (
    <span className="relative inline-flex">
      <Link
        href="/friends"
        aria-label={label}
        aria-current={current ? "page" : undefined}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-card transition-colors focus-visible:ring-2 focus-visible:ring-primary/50 ${
          active
            ? "border-primary/40 bg-primary text-primary-foreground"
            : "border-border bg-surface text-foreground hover:bg-surface-muted"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden
        >
          <circle cx="9" cy="8" r="3.25" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
          <path d="M15.5 4.9a3.25 3.25 0 0 1 0 6.2" />
          <path d="M17 13.8a5.5 5.5 0 0 1 3.5 5.2" />
        </svg>
        {showBadge && paymentsToConfirm === 0 ? (
          <span aria-hidden className={badgeClass}>
            {others > 9 ? "9+" : others}
          </span>
        ) : null}
      </Link>
      {showBadge && paymentsToConfirm > 0 ? (
        <Link
          href="/friends/payments"
          aria-label={`Ver ${paymentsToConfirm} ${paymentsToConfirm === 1 ? "pago por confirmar" : "pagos por confirmar"}`}
          className={`${badgeClass} transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-primary/50`}
        >
          {paymentsToConfirm > 9 ? "9+" : paymentsToConfirm}
        </Link>
      ) : null}
    </span>
  );
}
