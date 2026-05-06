interface FormErrorProps {
  message?: string;
  className?: string;
}

export function FormError({
  message,
  className,
}: FormErrorProps): React.ReactElement | null {
  if (!message) {
    return null;
  }

  return (
    <p
      className={["text-[13px] text-destructive mt-1.5 font-normal", className]
        .filter(Boolean)
        .join(" ")}
    >
      {message}
    </p>
  );
}
