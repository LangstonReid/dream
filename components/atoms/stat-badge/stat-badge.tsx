type StatBadgeTone = "neutral" | "accent";

interface StatBadgeProps {
  label: string;
  value: number | undefined;
  tone?: StatBadgeTone;
  pulse?: boolean;
}

const toneClasses: Record<StatBadgeTone, string> = {
  neutral: "bg-black/[0.04] text-foreground border-border/70",
  accent: "bg-primary/10 text-primary border-primary/30",
};

export function StatBadge({
  label,
  value,
  tone = "neutral",
  pulse = false,
}: StatBadgeProps): React.ReactElement {
  const display = value === undefined ? "—" : value.toLocaleString();
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
        toneClasses[tone],
      ].join(" ")}
    >
      {pulse && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 animate-ping" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
        </span>
      )}
      <span className="font-bold tabular-nums">{display}</span>
      <span className="text-muted-foreground font-medium">{label}</span>
    </span>
  );
}
