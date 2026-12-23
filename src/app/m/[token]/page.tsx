import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KiboLogo } from "@/components/ui/KiboLogo";
import { ClaimItemsPanel } from "@/features/splits/components/ClaimItemsPanel";
import { SupabaseClaimSessionRepository } from "@/features/splits/infrastructure/supabase/SupabaseClaimSession.repository";
import { GUEST_TOKEN_PATTERN } from "@/features/splits/infrastructure/supabase/SupabaseGuestShare.repository";
import { createClient } from "@/lib/supabase/server";

// Link para que cada uno marque lo suyo en un ticket (KIBO-183). Público: el
// token es la credencial, así que no se indexa ni se manda como referrer.
export const metadata: Metadata = {
  title: "Marca lo tuyo · Kibo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

type ClaimPageProps = {
  params: Promise<{ token: string }>;
};

export default async function ClaimItemsPage({ params }: ClaimPageProps) {
  const { token } = await params;
  if (!GUEST_TOKEN_PATTERN.test(token)) notFound();

  const result = await new SupabaseClaimSessionRepository(await createClient()).view(token);
  if (!result.success || !result.data) notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(4rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-2">
        <KiboLogo className="h-7 w-7" />
        <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-foreground">
          kibo
        </span>
      </header>
      <ClaimItemsPanel token={token} initial={result.data} />
    </main>
  );
}
