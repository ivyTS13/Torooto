import React from "react";

/**
 * Minimalist geometric motif for Tarot card backs adapting to Day/Night tokens.
 */
export default function CardBackMotif({ romanNumeral = "I", compact = false }) {
  return (
    <span className="relative block h-full w-full overflow-hidden bg-card-back text-card-line select-none pointer-events-none">
      {/* Single clean architectural hairline border */}
      <span className="block absolute inset-[6px] border border-card-line/20 rounded-[2px]" />

      {/* Minimal geometric axis */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 200"
        className="absolute inset-0 h-full w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line
          x1="60"
          y1="28"
          x2="60"
          y2="172"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="0.9"
        />
        <line
          x1="28"
          y1="100"
          x2="92"
          y2="100"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="0.9"
        />
        <circle
          cx="60"
          cy="100"
          r="20"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <circle cx="60" cy="100" r="2.5" fill="currentColor" fillOpacity="0.72" />
      </svg>

      {!compact && (
        <span className="block absolute top-3.5 left-0 right-0 text-center">
          <span className="font-mono text-[9px] tracking-[0.22em] text-card-line/65">
            {romanNumeral}
          </span>
        </span>
      )}
    </span>
  );
}
