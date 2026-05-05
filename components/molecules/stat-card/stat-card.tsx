import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: number | null;
  icon?: LucideIcon;
  loading?: boolean;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  loading = false,
}: StatCardProps): React.ReactElement {
  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        {Icon && <Icon size={14} className="text-muted-foreground/70" />}
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </p>
      </div>
      {loading ? (
        <div className="h-9 w-16 bg-black/5 rounded animate-pulse" />
      ) : (
        <p className="text-3xl font-bold tracking-tight text-foreground">
          {(value ?? 0).toLocaleString()}
        </p>
      )}
    </div>
  );
}
