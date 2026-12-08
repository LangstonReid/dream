/**
 * Code-drawn envelope. Paper coloured; the flap closes and a wax seal in Dream
 * purple lands as the page loads (600ms, once), then a dotted arc rises and
 * fades. `open` draws it with the flap up and no seal (expired link). Under
 * reduced motion the final frame renders immediately.
 */
export function Envelope({
  open = false,
}: {
  open?: boolean;
}): React.ReactElement {
  return (
    <div className="relative mx-auto h-[120px] w-[180px]" aria-hidden="true">
      <svg viewBox="0 0 180 120" className="h-full w-full overflow-visible">
        <title>Envelope</title>
        <rect
          x="10"
          y="30"
          width="160"
          height="84"
          fill="var(--surface)"
          stroke="var(--line)"
        />
        <path d="M10 30 L90 84 L170 30" fill="none" stroke="var(--line)" />
        <path
          d="M10 114 L74 72 M170 114 L106 72"
          fill="none"
          stroke="var(--line)"
        />
        {/* flap */}
        <path
          d="M10 30 L90 84 L170 30 Z"
          fill="var(--paper-2)"
          stroke="var(--line)"
          style={{
            transformOrigin: "90px 30px",
            transform: open ? "scaleY(-1)" : undefined,
            animation: open ? undefined : "dream-flap 600ms ease both",
          }}
        />
        {!open ? (
          <g
            style={{
              transformOrigin: "92px 78px",
              animation: "dream-seal 300ms 500ms ease both",
            }}
          >
            <circle cx="92" cy="78" r="7" fill="var(--theme)" />
            <circle
              cx="92"
              cy="78"
              r="4.5"
              fill="none"
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1"
            />
          </g>
        ) : null}
        {!open ? (
          <path
            d="M92 66 C 100 40, 120 24, 150 6"
            fill="none"
            stroke="var(--mute)"
            strokeWidth="1.5"
            strokeDasharray="0 6"
            strokeLinecap="round"
            style={{ animation: "dream-arc 900ms 800ms ease both" }}
          />
        ) : null}
      </svg>
      <style>{`
        @keyframes dream-flap { from { transform: scaleY(-1); } to { transform: scaleY(1); } }
        @keyframes dream-seal { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        @keyframes dream-arc { 0% { opacity: 0; } 30% { opacity: 1; } 100% { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) {
          [style*="dream-flap"], [style*="dream-seal"] { animation: none !important; }
          [style*="dream-arc"] { animation: none !important; opacity: 0 !important; }
        }
      `}</style>
    </div>
  );
}
