import { PageSkeleton } from "@/components/PageSkeleton";

export default function NewDebtLoading() {
  return <PageSkeleton variant="form" withAmountCard rows={3} />;
}
