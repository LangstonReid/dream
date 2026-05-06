interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  children: React.ReactNode;
  htmlFor?: string;
}

export function Label({
  children,
  htmlFor,
  className,
  ...props
}: LabelProps): React.ReactElement {
  return (
    <label
      htmlFor={htmlFor}
      className={[
        "block text-sm font-medium text-foreground mb-1.5 tracking-tight",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </label>
  );
}
