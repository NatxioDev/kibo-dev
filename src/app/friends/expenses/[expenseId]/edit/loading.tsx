import { PageSkeleton } from "@/components/PageSkeleton";

export default function EditSharedExpenseLoading() {
  return <PageSkeleton variant="form" withAmountCard rows={4} />;
}
