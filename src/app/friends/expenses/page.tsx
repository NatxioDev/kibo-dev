import { PageHeader } from "@/components/PageHeader";
import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/motion/Reveal";
import { Alert } from "@/components/ui/Alert";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { SharedExpenseList } from "@/features/splits/components/SharedExpenseList";

export default async function FriendsExpensesPage() {
  const { splitRepository } = await createServerDependencies();
  const result = await splitRepository.listSharedExpenses();

  return (
    <PageShell>
      <Reveal>
        <PageHeader
          back={{ href: "/friends", label: "Amigos" }}
          title="Gastos compartidos"
          description="Todos los gastos que dividiste con tus amigos."
        />
      </Reveal>

      {result.success ? (
        <Reveal>
          <SharedExpenseList expenses={result.data} />
        </Reveal>
      ) : (
        <Alert>{result.error}</Alert>
      )}
    </PageShell>
  );
}
