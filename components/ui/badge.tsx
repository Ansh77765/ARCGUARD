import { cn } from "@/lib/utils";
import type { RequestStatus } from "@/lib/types";

const STATUS_STYLES: Record<RequestStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  accepted: "bg-arc-50 text-arc-700 border-arc-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-ink-100 text-ink-500 border-ink-200",
  expired: "bg-ink-100 text-ink-400 border-ink-200",
};

const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "Pending",
  accepted: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
  expired: "Expired",
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        STATUS_STYLES[status]
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

const PAYMENT_TYPE_STYLES: Record<string, string> = {
  instant: "bg-ink-100 text-ink-700 border-ink-200",
  protected: "bg-arc-50 text-arc-700 border-arc-200",
};

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  instant: "Instant",
  protected: "Protected",
};

export function PaymentTypeBadge({ type }: { type: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        PAYMENT_TYPE_STYLES[type] ?? PAYMENT_TYPE_STYLES.protected
      )}
    >
      {PAYMENT_TYPE_LABELS[type] ?? type}
    </span>
  );
}
