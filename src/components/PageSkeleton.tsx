type PageSkeletonProps = {
  /**
   * Shape of the page that is loading, so the skeleton matches what replaces it:
   * - `list`: header + grouped rows (lists, menus).
   * - `form`: back link + title + fields + submit button.
   * - `detail`: back link + title + a summary card + a group of rows.
   */
  variant?: "list" | "form" | "detail";
  /** `list`: rows in the group. `form`: fields. `detail`: rows in the group. */
  rows?: number;
  /** `list` only: filter/search bar under the header. */
  withToolbar?: boolean;
  /** `form` only: big amount card on top, like the transaction form. */
  withAmountCard?: boolean;
};

const block = "animate-pulse bg-surface-muted";

function BackLinkSkeleton() {
  return <div className={`h-9 w-28 rounded-control ${block}`} />;
}

function ListGroupSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className={`ml-4 h-3 w-16 rounded ${block}`} />
      <div className="flex flex-col divide-y divide-track rounded-card bg-surface-muted/60">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <div className={`h-10 w-10 shrink-0 rounded-full ${block}`} />
            <div className="flex flex-1 flex-col gap-1.5">
              <div className={`h-3.5 w-2/5 rounded ${block}`} />
              <div className={`h-3 w-3/5 rounded ${block}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton({
  variant = "list",
  rows = 5,
  withToolbar = false,
  withAmountCard = false,
}: PageSkeletonProps) {
  return (
    <main
      aria-busy="true"
      aria-label="Cargando…"
      className="skeleton-enter flex min-h-full flex-1 flex-col px-4 pt-8 pb-16"
    >
      <div className="mx-auto flex w-full max-w-md flex-col gap-7">
        {variant === "list" ? (
          <>
            <div className="flex flex-col gap-4">
              <div className={`h-6 w-24 rounded-control ${block}`} />
              <div className={`h-10 w-56 rounded-2xl ${block}`} />
            </div>
            {withToolbar ? <div className={`h-11 rounded-control ${block}`} /> : null}
            <ListGroupSkeleton rows={rows} />
          </>
        ) : null}

        {variant === "form" ? (
          <>
            <div className="flex flex-col gap-4">
              <BackLinkSkeleton />
              <div className={`h-10 w-56 rounded-2xl ${block}`} />
            </div>
            <div className="flex flex-col gap-6">
              {withAmountCard ? <div className={`h-36 rounded-card ${block}`} /> : null}
              {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <div className={`ml-1 h-3 w-20 rounded ${block}`} />
                  <div className={`h-12 rounded-control ${block}`} />
                </div>
              ))}
              <div className={`h-12 rounded-control ${block}`} />
            </div>
          </>
        ) : null}

        {variant === "detail" ? (
          <>
            <div className="flex flex-col gap-4">
              <BackLinkSkeleton />
              <div className="flex flex-col gap-2">
                <div className={`h-3 w-16 rounded ${block}`} />
                <div className={`h-10 w-56 rounded-2xl ${block}`} />
              </div>
            </div>
            <div className={`h-40 rounded-card ${block}`} />
            <ListGroupSkeleton rows={rows} />
          </>
        ) : null}
      </div>
    </main>
  );
}
