type BadgeVariant =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "gold";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-muted/40 text-muted-foreground border-border",
  primary: "bg-primary/15 text-primary border-primary/30",
  secondary: "bg-secondary/15 text-secondary border-secondary/30",
  success: "bg-green-500/15 text-green-400 border-green-500/30",
  warning: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  danger: "bg-destructive/15 text-destructive border-destructive/30",
  info: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  gold: "bg-yellow-400/15 text-yellow-700 border-yellow-400/40",
};

export function Badge({
  children,
  variant = "default",
  className,
}: BadgeProps): React.ReactElement {
  return (
    <span
      className={[
        "inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border tracking-wide",
        variantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
