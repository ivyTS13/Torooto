import React from "react";
import { Link } from "react-router-dom";
import FilmGrainOverlay from "../components/common/FilmGrainOverlay";

const ServerError = () => {
  return (
    <main className="tarot-canvas min-h-[100dvh] flex flex-col items-center justify-center px-6 py-12 font-sans text-[#EDE7DC]">
      <FilmGrainOverlay />
      <div className="relative z-10 flex max-w-md w-full flex-col items-center text-center">
        <p className="font-mono text-xs uppercase tracking-[0.26em] text-[#E4B8B0] tabular-nums mb-2">
          Plate 500
        </p>

        <h1 className="font-display text-3xl sm:text-4xl tracking-[0.08em] uppercase text-[#F7F3EB] mb-3">
          Server Error
        </h1>

        <p className="text-sm text-[#9E9689] leading-relaxed max-w-[42ch]">
          Something went wrong while fulfilling your request. Try reloading the page or return to the Reading Room.
        </p>

        <div className="brass-divider w-24 my-7" />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-sm bg-[#5E1914] hover:bg-[#74211B] border border-[#8B3A32] px-5 py-2.5 text-xs font-semibold text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            Reload Page
          </button>
          <Link
            to="/"
            className="rounded-sm border border-white/[0.12] bg-[#141218] hover:border-[#C5A059]/60 px-5 py-2.5 text-xs font-medium text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            Return Home
          </Link>
        </div>
      </div>
    </main>
  );
};

export default ServerError;
