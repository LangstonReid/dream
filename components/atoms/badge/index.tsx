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
  success: "bg-success-bg text-success-fg border-success-bd",
  warning: "bg-warning-bg text-warning-fg border-warning-bd",
  danger: "bg-danger-bg text-danger-fg border-danger-bd",
  info: "bg-info-bg text-info-fg border-info-bd",
  gold: "bg-warning-bg text-warning-fg border-warning-bd",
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
