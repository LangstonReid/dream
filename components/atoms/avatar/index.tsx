interface AvatarProps {
  name?: string | null;
  email?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "w-7 h-7 text-[11px]",
  md: "w-9 h-9 text-sm",
  lg: "w-11 h-11 text-base",
};

export function Avatar({
  name,
  email,
  size = "md",
  className,
}: AvatarProps): React.ReactElement {
  const initials = name
    ? name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : (email?.[0]?.toUpperCase() ?? "?");

  return (
    <div
      className={[
        "rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0 select-none",
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={name ?? email ?? "User"}
    >
      {initials}
    </div>
  );
}
