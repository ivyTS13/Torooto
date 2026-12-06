import React from "react";
import { Link } from "react-router-dom";
import FilmGrainOverlay from "../components/common/FilmGrainOverlay";

const AccessDenied = () => {
  return (
    <main className="tarot-canvas min-h-[100dvh] flex flex-col items-center justify-center px-6 py-12 font-sans text-[#EDE7DC]">
      <FilmGrainOverlay />
      <div className="relative z-10 flex max-w-md w-full flex-col items-center text-center">
        <p className="font-mono text-xs uppercase tracking-[0.26em] text-[#C5A059] tabular-nums mb-2">
          Plate 403
        </p>

        <h1 className="font-display text-3xl sm:text-4xl tracking-[0.08em] uppercase text-[#F7F3EB] mb-3">
          Access Restricted
        </h1>

        <p className="text-sm text-[#9E9689] leading-relaxed max-w-[44ch]">
          Your current account does not have permission to view this section. Sign in with an authorized account or return home.
        </p>

        <div className="brass-divider w-24 my-7" />

        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] px-6 py-2.5 text-xs font-semibold text-[#0B0A0E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
        >
          Return to Reading Room
        </Link>
      </div>
    </main>
  );
};

export default AccessDenied;
