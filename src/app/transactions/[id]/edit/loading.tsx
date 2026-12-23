import { PageSkeleton } from "@/components/PageSkeleton";

export default function EditTransactionLoading() {
  return <PageSkeleton variant="form" withAmountCard rows={4} />;
}
