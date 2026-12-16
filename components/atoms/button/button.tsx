type ButtonVariant = "primary" | "secondary" | "outline" | "link";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  className?: string;
  onClick?: () => void;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:opacity-90",
  secondary: "bg-accent text-primary-foreground hover:opacity-80",
  outline:
    "bg-transparent border border-border text-foreground hover:bg-primary-tint hover:border-primary",
  link: "bg-transparent text-primary hover:underline",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-3 py-2 text-sm",
  md: "px-6 py-3 text-base",
  lg: "px-8 py-4 text-lg",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  type = "button",
  className,
  onClick,
}: ButtonProps): React.ReactElement {
  return (
    <button
      data-dream-button=""
      className={[
        "inline-flex items-center justify-center rounded-sm",
        "font-semibold cursor-pointer transition-opacity duration-200 ease-in-out",
        "border-none outline-none tracking-tight",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        variantClasses[variant],
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled}
      type={type}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
