import { PageSkeleton } from "@/components/PageSkeleton";

export default function SharedExpenseLoading() {
  return <PageSkeleton variant="detail" rows={4} />;
}
