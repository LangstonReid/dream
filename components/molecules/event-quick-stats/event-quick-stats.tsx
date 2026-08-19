import { RefreshCw } from "lucide-react";

interface EventQuickStatsProps {
  items: ReadonlyArray<{
    label: string;
    value: React.ReactNode;
  }>;
  onRefresh: () => void;
  className?: string;
}

export function EventQuickStats({
  items,
  onRefresh,
  className,
}: EventQuickStatsProps): React.ReactElement {
  return (
    <aside
      className={`h-fit rounded-lg border border-border bg-surface p-5 shadow-[var(--card-shadow)] ${className ?? ""}`}
    >
      <p className="mb-4 border-b border-border pb-3 text-xs font-semibold uppercase tracking-[0.18em] text-text-faint font-heading">
        Quick Stats
      </p>
      <div className="space-y-4">
        {items.map(({ label, value }, index) => (
          <div
            key={label}
            className={`flex items-center justify-between gap-4 py-3.5 ${index < items.length - 1 ? "border-b border-border" : ""}`}
          >
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className="text-2xl font-semibold text-accent">{value}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onRefresh}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-sm border border-border-strong bg-white2 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2"
      >
        <RefreshCw size={15} />
        Refresh
      </button>
    </aside>
  );
}
