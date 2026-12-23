import { PageSkeleton } from "@/components/PageSkeleton";

export default function TransactionDetailLoading() {
  return <PageSkeleton variant="detail" rows={4} />;
}
