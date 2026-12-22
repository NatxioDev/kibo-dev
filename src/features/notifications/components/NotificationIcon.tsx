import type { Notification } from "@/features/notifications/domain/models/Notification";

const PATHS: Record<Notification["category"], string[]> = {
  shared_expenses: ["M6 2h12v20l-3-2-3 2-3-2-3 2z", "M9 8h6", "M9 12h6"],
  payments: ["M3 6h18v13H3z", "M3 10h18", "M7 15h3"],
  releases: ["M12 3l2.4 5.6L20 9l-4.3 3.9L17 19l-5-3-5 3 1.3-6.1L4 9l5.6-.4z"],
  marketing: ["M4 10v4h3l5 4V6L7 10z", "M16 9a4 4 0 0 1 0 6"],
};

export function NotificationIcon({
  category,
  unread,
}: {
  category: Notification["category"];
  unread: boolean;
}) {
  return (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
        unread ? "bg-primary text-primary-foreground" : "bg-surface-muted text-foreground"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        {PATHS[category].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}
