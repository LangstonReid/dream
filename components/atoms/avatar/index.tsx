interface AvatarProps {
  /** Photo URL, when set, renders as an <img>. Falls back to initials when null/empty. */
  photoUrl?: string | null;
  name?: string | null;
  email?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  /**
   * Override the rounding. Defaults to a circle. Use `"square"` for the rounded
   * 2xl tile shape used in admin lists and profile headers.
   */
  shape?: "circle" | "square";
  className?: string;
}

const sizeClasses = {
  sm: "w-7 h-7 text-[11px]",
  md: "w-9 h-9 text-sm",
  lg: "w-11 h-11 text-base",
  xl: "w-16 h-16 text-xl",
};

function initialsFor(name?: string | null, email?: string | null): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return (parts[0][0] ?? "?").toUpperCase();
    return (
      (parts[0][0] ?? "") + (parts[parts.length - 1][0] ?? "")
    ).toUpperCase();
  }
  return (email?.[0] ?? "?").toUpperCase();
}

export function Avatar({
  photoUrl,
  name,
  email,
  size = "md",
  shape = "circle",
  className,
}: AvatarProps): React.ReactElement {
  const radius = shape === "square" ? "rounded-lg" : "rounded-full";
  const ariaLabel = name ?? email ?? "User";

  if (photoUrl) {
    return (
      // biome-ignore lint/a11y/useAltText: alt comes from name/email
      <img
        src={photoUrl}
        alt={ariaLabel}
        className={[
          radius,
          "object-cover shrink-0 select-none",
          sizeClasses[size],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      />
    );
  }

  return (
    <div
      className={[
        radius,
        "bg-primary/15 text-primary font-bold flex items-center justify-center shrink-0 select-none",
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="img"
      aria-label={ariaLabel}
    >
      {initialsFor(name, email)}
    </div>
  );
}
