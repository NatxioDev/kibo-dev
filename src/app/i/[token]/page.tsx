import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { KiboLogo } from "@/components/ui/KiboLogo";
import { GuestJoinPanel, GuestPayPanel } from "@/features/splits/components/GuestPayPanel";
import { loadGuestPaymentQr } from "@/features/splits/infrastructure/guestPaymentQr";
import {
  GUEST_TOKEN_PATTERN,
  SupabaseGuestShareRepository,
} from "@/features/splits/infrastructure/supabase/SupabaseGuestShare.repository";
import {
  formatMoneyAmount,
  formatTransactionDate,
} from "@/features/transactions/components/formatters";
import { createClient } from "@/lib/supabase/server";

// Link de un invitado sin cuenta (KIBO-182). Público: el token es la
// credencial, así que la página no se indexa ni manda el link como referrer.
export const metadata: Metadata = {
  title: "Tu parte · Kibo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

type GuestPageProps = {
  params: Promise<{ token: string }>;
};

export default async function GuestSharePage({ params }: GuestPageProps) {
  const { token } = await params;
  if (!GUEST_TOKEN_PATTERN.test(token)) notFound();

  const supabase = await createClient();
  const [viewResult, claims] = await Promise.all([
    new SupabaseGuestShareRepository(supabase).view(token),
    supabase.auth.getClaims(),
  ]);
  if (!viewResult.success || !viewResult.data) notFound();

  const view = viewResult.data;
  const signedIn = Boolean(claims.data?.claims?.sub);
  const qr = view.showPaymentQr ? await loadGuestPaymentQr(token) : null;
  const amount = formatMoneyAmount(view.amount, view.currency);
  const what = [view.merchant?.trim(), formatTransactionDate(view.date)]
    .filter(Boolean)
    .join(" · ");

  const open = view.status === "pending" || view.status === "reported_paid";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(4rem,env(safe-area-inset-bottom))]">
      <header>
        <KiboLogo className="h-7" />
      </header>

      <section className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-muted-foreground">
          {view.guestName}, {view.payerName} te pasó tu parte
        </p>
        <p className="font-display text-5xl font-extrabold tracking-[-0.045em] tabular-nums text-foreground">
          {amount}
        </p>
        {what ? <p className="text-sm text-muted-foreground">{what}</p> : null}
        {view.dependents.length > 0 ? (
          <p className="text-sm text-pretty text-muted-foreground">
            Incluye la parte de{" "}
            {view.dependents
              .map(
                (dependent) =>
                  `${dependent.name} (${formatMoneyAmount(dependent.amount, view.currency)})`,
              )
              .join(", ")}
            .
          </p>
        ) : null}
      </section>

      <Card className="px-5 py-5">
        <GuestPayPanel
          token={token}
          status={view.status}
          payerName={view.payerName}
          qr={qr}
        />
      </Card>

      {open ? (
        <div className="rounded-card border border-border px-5 py-4">
          <GuestJoinPanel token={token} payerName={view.payerName} signedIn={signedIn} />
        </div>
      ) : null}

      <p className="text-center text-xs text-pretty text-muted-foreground">
        Kibo es una app para llevar tus gastos y las cuentas con amigos. No cobra ni mueve dinero.
      </p>
    </main>
  );
}
