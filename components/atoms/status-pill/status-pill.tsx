import { Tooltip } from "@/components/atoms/tooltip";
import { type EventStatusView, STATUS_META } from "@/lib/organizer/vocabulary";

/** An event's status as a pill. The hint shows on hover and focus. */
export function StatusPill({
  status,
  className = "",
}: {
  status: EventStatusView;
  className?: string;
}): React.ReactElement {
  const meta = STATUS_META[status];
  return (
    <Tooltip label={meta.hint}>
      <span
        className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.className} ${className}`}
      >
        {meta.label}
      </span>
    </Tooltip>
  );
}
