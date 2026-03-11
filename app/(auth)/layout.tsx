import styles from './layout.module.css';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={styles.root}>
      {/* SVG dot-grid pattern background */}
      <svg className={styles.patternSvg} aria-hidden="true">
        <defs>
          <pattern id="auth-dots" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1.5" fill="#ed295d" fillOpacity="0.2" />
          </pattern>
          <radialGradient id="auth-glow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#ed295d" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0b0b0b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-dots)" />
        <rect width="100%" height="100%" fill="url(#auth-glow)" />
      </svg>

      {/* Card */}
      <div className={styles.card}>
        <span className={styles.cornerTR} aria-hidden="true" />
        <span className={styles.cornerBL} aria-hidden="true" />
        <div className={styles.cardBody}>{children}</div>
      </div>
    </div>
  );
}
