import { PageHeader } from "@/components/PageHeader";
import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/motion/Reveal";
import { Alert } from "@/components/ui/Alert";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { PaymentsInbox } from "@/features/splits/components/PaymentsInbox";

export default async function FriendsPaymentsPage() {
  const { splitRepository } = await createServerDependencies();
  const result = await splitRepository.listPendingPayments();

  return (
    <PageShell>
      <Reveal>
        <PageHeader
          back={{ href: "/friends", label: "Amigos" }}
          title="Pagos"
          description="Las liquidaciones que están esperando que alguien las confirme."
        />
      </Reveal>

      {result.success ? (
        <Reveal>
          <PaymentsInbox payments={result.data} />
        </Reveal>
      ) : (
        <Alert>{result.error}</Alert>
      )}
    </PageShell>
  );
}
