import Link from "next/link";
import { Reveal } from "@/components/motion/Reveal";
import { Stagger } from "@/components/motion/Stagger";
import { buttonClassName } from "@/components/ui/Button";
import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import { ListCategories } from "@/features/categories/application/ListCategories.application";
import { categoryColors } from "@/features/categories/categoryColor";
import {
  GetDashboardData,
  parseDashboardCurrency,
} from "@/features/dashboard/application/GetDashboardData.application";
import { BalanceHeroCard } from "@/features/dashboard/components/BalanceHeroCard";
import { DashboardEmptyState } from "@/features/dashboard/components/DashboardEmptyState";
import { DashboardErrorState } from "@/features/dashboard/components/DashboardErrorState";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import { ExpensesByCategory } from "@/features/dashboard/components/ExpensesByCategory";
import { HomeAttention } from "@/features/dashboard/components/HomeAttention";
import { RecentTransactions } from "@/features/dashboard/components/RecentTransactions";
import { parseDashboardPeriod } from "@/features/dashboard/utils/period";
import { InstallInvite } from "@/features/install/components/InstallInvite";
import { selectMascotMood } from "@/features/mascot/selectMascotMood";
import { OfflineSnapshotWriter } from "@/features/offline/components/OfflineSnapshotWriter";
import { PendingTransactionsCard } from "@/features/offline/components/PendingTransactionsCard";
import { buildOfflineSnapshot } from "@/features/offline/offlineSnapshot";
import { GetCurrentProfile } from "@/features/profile/application/GetCurrentProfile.application";

type HomePageProps = {
  searchParams: Promise<{ period?: string; currency?: string }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const period = parseDashboardPeriod(params.period);
  const currency = parseDashboardCurrency(params.currency);
  const {
    dashboardRepository,
    profileRepository,
    categoryRepository,
    splitRepository,
    accountRepository,
  } = await createServerDependencies();
  const [result, profileResult, categoriesResult, attention, payments, accountsResult] =
    await Promise.all([
      new GetDashboardData(dashboardRepository).execute({ period, currency }),
      new GetCurrentProfile(profileRepository).execute(),
      new ListCategories(categoryRepository).execute(),
      splitRepository.listAttention(),
      splitRepository.countPendingPayments(),
      accountRepository.listActive(),
    ]);
  const displayName = profileResult.success
    ? profileResult.data.display_name
    : null;
  const colors = categoryColors(
    categoriesResult.success ? categoriesResult.data : [],
  );
  const headerMood =
    result.success && !result.data.isEmpty
      ? selectMascotMood({ ...result.data, signals: result.data.mascot })
      : null;
  // Solo la vista por defecto (este mes, BOB) es la que se ve al abrir Kibo sin conexión.
  const offlineSnapshot =
    result.success && profileResult.success && !params.period && !params.currency
      ? buildOfflineSnapshot({
          userId: profileResult.data.id,
          data: result.data,
          accounts: accountsResult.success ? accountsResult.data : [],
          categories: categoriesResult.success ? categoriesResult.data : [],
        })
      : null;

  return (
    <main className="flex min-h-full flex-1 flex-col px-4 pt-8 pb-32">
      {offlineSnapshot ? <OfflineSnapshotWriter snapshot={offlineSnapshot} /> : null}
      <Stagger className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <Reveal as="header">
          <DashboardHeader displayName={displayName} mood={headerMood} />
        </Reveal>

        {!result.success ? (
          <Reveal>
            <DashboardErrorState />
          </Reveal>
        ) : (
          <Reveal>
            <BalanceHeroCard
              period={result.data.period}
              currency={result.data.currency}
              periodLabel={result.data.periodLabel}
              balance={result.data.balance}
              income={result.data.income}
              expense={result.data.expense}
              comparison={result.data.comparison}
            />
          </Reveal>
        )}

        {/* Lo que espera al usuario va antes que el resumen: se resuelve en un toque. */}
        <Reveal>
          <HomeAttention
            items={attention.success ? attention.data : []}
            pendingPayments={payments.success ? payments.data : 0}
          />
        </Reveal>

        {/* Sin Reveal: devuelve null si no hay nada esperando conexión. */}
        {profileResult.success ? (
          <PendingTransactionsCard userId={profileResult.data.id} />
        ) : null}

        {/* Sin Reveal: devuelve null fuera de celulares y un contenedor vacío sumaría un hueco. */}
        <InstallInvite />

        {result.success ? (
          result.data.isEmpty ? (
            <Reveal>
              <DashboardEmptyState />
            </Reveal>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Reveal>
                <ExpensesByCategory
                  items={result.data.expensesByCategory}
                  currency={result.data.currency}
                  colors={colors}
                />
              </Reveal>
              <Reveal>
                <RecentTransactions
                  transactions={result.data.recent}
                  colors={colors}
                />
              </Reveal>
            </div>
          )
        ) : null}
      </Stagger>

      <Link
        href="/transactions/new"
        className={buttonClassName({
          size: "lg",
          className:
            "fixed right-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-40 shadow-xl sm:right-[max(1rem,calc((100vw-48rem)/2))]",
        })}
      >
        <span aria-hidden className="text-xl leading-none">+</span>
        Registrar
      </Link>
    </main>
  );
}
