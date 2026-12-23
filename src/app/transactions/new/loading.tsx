import { PageSkeleton } from "@/components/PageSkeleton";

export default function NewTransactionLoading() {
  return <PageSkeleton variant="form" withAmountCard rows={4} />;
}
