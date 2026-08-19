export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-background py-6 px-4 overflow-hidden">
      {/* SVG dot-grid pattern background */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-0"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="auth-dots"
            x="0"
            y="0"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="1.5"
              cy="1.5"
              r="1.5"
              fill="var(--accent)"
              fillOpacity="0.2"
            />
          </pattern>
          <radialGradient id="auth-glow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.1" />
            <stop offset="100%" stopColor="var(--heading)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-dots)" />
        <rect width="100%" height="100%" fill="url(#auth-glow)" />
      </svg>

      {/* Card */}
      <div className="relative z-10 w-full max-w-[480px] bg-surface border border-border rounded-xl shadow-[var(--card-shadow)] overflow-hidden animate-[cardIn_0.4s_cubic-bezier(0.22,1,0.36,1)_both]">
        {/* Corner accents via pseudo — use spans instead */}
        <span
          className="absolute top-0 left-0 w-9 h-9 border-t-2 border-l-2 border-primary rounded-tl-xl pointer-events-none z-10"
          aria-hidden="true"
        />
        <span
          className="absolute top-0 right-0 w-9 h-9 border-t-2 border-r-2 border-primary rounded-tr-xl pointer-events-none z-10"
          aria-hidden="true"
        />
        <span
          className="absolute bottom-0 left-0 w-9 h-9 border-b-2 border-l-2 border-primary rounded-bl-xl pointer-events-none z-10"
          aria-hidden="true"
        />
        <span
          className="absolute bottom-0 right-0 w-9 h-9 border-b-2 border-r-2 border-primary rounded-br-xl pointer-events-none z-10"
          aria-hidden="true"
        />

        <div className="p-9 max-sm:p-6">{children}</div>
      </div>
    </div>
  );
}
