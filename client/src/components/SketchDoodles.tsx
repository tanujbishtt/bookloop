/** Decorative coffee-ring stain SVG — landing page ONLY. */
export function CoffeeStain({ className = '' }: { className?: string | undefined }) {
  return (
    <svg
      viewBox="0 0 180 180"
      className={`pointer-events-none select-none opacity-[0.09] ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="92" cy="88" r="62" stroke="#0E2A5C" strokeWidth="6" />
      <circle cx="88" cy="92" r="59" stroke="#333333" strokeWidth="2.5" strokeDasharray="34 14" />
      <circle cx="96" cy="84" r="65" stroke="#0E2A5C" strokeWidth="1.5" strokeDasharray="18 22" />
      <path d="M52 132c16 14 48 20 74 4" stroke="#333333" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Decorative hand-drawn red-ink wavy underline (aria-hidden). */
export function SketchUnderline({ className = '' }: { className?: string | undefined }) {
  return (
    <svg
      viewBox="0 0 220 14"
      className={`h-3 w-48 max-w-full text-accent ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 9 C42 3, 88 12, 132 6 C164 2, 194 9, 218 5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Hand-drawn curved arrow pointing down-left toward a card or element. */
export function SketchArrow({ className = '' }: { className?: string | undefined }) {
  return (
    <svg
      viewBox="0 0 110 54"
      className={`h-12 w-24 text-ink ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M104 6 C72 2, 34 10, 14 44"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10 30 L13 46 L28 40"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Hand-drawn horizontal step arrow (desktop How It Works). */
export function StepArrow({ className = '' }: { className?: string | undefined }) {
  return (
    <svg
      viewBox="0 0 72 28"
      className={`h-7 w-16 text-ink ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 16 C22 8, 44 20, 66 13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M56 7 L68 13 L58 21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Inline SVG textbook cover placeholder (no external images, fixed aspect ratio). */
export function TextbookCoverIllustration({
  label = 'Illustrated textbook cover',
  compact = false,
  accentBand = '#FFFFA5',
}: {
  label?: string | undefined;
  compact?: boolean | undefined;
  accentBand?: string | undefined;
}) {
  return (
    <svg
      viewBox="0 0 320 240"
      width="320"
      height="240"
      className="h-full w-full"
      role="img"
      aria-label={label}
    >
      <rect width="320" height="240" fill="#EAE4D6" />
      <path
        d="M0 40H320M0 80H320M0 120H320M0 160H320M0 200H320"
        stroke="#0E2A5C"
        strokeOpacity="0.07"
        strokeWidth="1"
      />
      <g transform="translate(88 26) rotate(-4 72 92)">
        <rect x="10" y="10" width="136" height="172" rx="6" fill="#0E2A5C" fillOpacity="0.16" />
        <rect
          x="4"
          y="4"
          width="136"
          height="172"
          rx="6"
          fill="#F4F1EA"
          stroke="#0E2A5C"
          strokeWidth={compact ? '3.5' : '2.5'}
        />
        <path d="M22 4V176" stroke="#0E2A5C" strokeWidth="2" />
        <rect x="4" y="4" width="18" height="172" rx="4" fill="#0E2A5C" fillOpacity="0.12" />
        <path
          d="M36 42 Q78 37 124 44 L122 68 Q78 72 34 66 Z"
          fill={accentBand}
          stroke="#333333"
          strokeWidth="1.2"
        />
        <path d="M40 54 H116" stroke="#0E2A5C" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M40 86 H112" stroke="#0E2A5C" strokeWidth="2" strokeLinecap="round" />
        <path d="M40 100 H96" stroke="#333333" strokeWidth="1.8" strokeLinecap="round" />
        <rect
          x="42"
          y="120"
          width="74"
          height="14"
          rx="3"
          fill="#F4F1EA"
          stroke="#0E2A5C"
          strokeWidth="1.6"
        />
        <rect
          x="42"
          y="140"
          width="74"
          height="14"
          rx="3"
          fill="#EAE4D6"
          stroke="#0E2A5C"
          strokeWidth="1.6"
        />
        <path d="M112 4 V28 L104 22 L96 28 V4" fill="#D12828" stroke="#0E2A5C" strokeWidth="1.4" />
      </g>
      {!compact ? (
        <>
          <path
            d="M258 46l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"
            fill="none"
            stroke="#0E2A5C"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="52" cy="196" r="3" fill="none" stroke="#333333" strokeWidth="1.4" />
        </>
      ) : null}
    </svg>
  );
}

/** Inline GitHub mark (brand icons were removed from lucide-react v1.x). */
export function GitHubIcon({ className = 'h-4 w-4 shrink-0' }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.55v-2.1c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.16 1.18a10.95 10.95 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}
