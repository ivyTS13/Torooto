import React, { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import SettingsPanel from "../SettingPanel";
import CardSlot from "../CardSlot";
import SemicircleDeck from "../SemicircleDeck";
import PileReadingModal from "../PileReadingModal";
import LunarPhaseDial from "../common/LunarPhaseDial";
import RegistrationMarks from "../common/RegistrationMarks";
import useDrawerStore from "../../stores/pileStore";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

function SpreadMoodAtmosphere({ drawnCards, embedded }) {
  const flippedCards = useDrawerStore((state) => state.flippedCards);

  const revealedCards = drawnCards.filter(
    (card) => card && flippedCards[card.card_id],
  );
  const revealedCount = revealedCards.length;
  const reversedCount = revealedCards.filter((card) => card.isReversed).length;
  const isShadowDominant =
    revealedCount > 0 && reversedCount >= Math.ceil(revealedCount / 2);

  const positionClass = embedded ? "absolute inset-0" : "fixed inset-0";

  return (
    <div
      aria-hidden="true"
      className={`${positionClass} pointer-events-none z-0 overflow-hidden`}
    >
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-ritual ${
          revealedCount > 0 && !isShadowDominant ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "radial-gradient(ellipse 65% 50% at 50% 42%, rgba(197, 160, 89, 0.08), transparent 72%)",
        }}
      />
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-ritual ${
          isShadowDominant ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "radial-gradient(ellipse 65% 50% at 50% 42%, rgba(94, 25, 20, 0.22), rgba(197, 160, 89, 0.04) 48%, transparent 75%)",
        }}
      />
    </div>
  );
}

export default function TarotWorkspace({ embedded = false }) {
  const fullDeck = useDrawerStore((state) => state.fullDeck);
  const fetchFullDeck = useDrawerStore((state) => state.fetchFullDeck);
  const drawnCards = useDrawerStore((state) => state.drawnCards);
  const availableCards = useDrawerStore((state) => state.availableCards);
  const isShuffling = useDrawerStore((state) => state.isShuffling);
  const error = useDrawerStore((state) => state.error);
  const isFetchingDeck = useDrawerStore((state) => state.isFetchingDeck);
  const cancelDrawSequence = useDrawerStore((state) => state.cancelDrawSequence);
  const startDrawSequence = useDrawerStore((state) => state.startDrawSequence);

  useEffect(() => {
    if (fullDeck.length === 0) fetchFullDeck();
    return () => cancelDrawSequence();
  }, [fullDeck.length, fetchFullDeck, cancelDrawSequence]);

  const hasDrawnCards = drawnCards.length > 0;
  const drawnCount = drawnCards.filter(Boolean).length;
  const isDonePicking =
    hasDrawnCards && drawnCards.every((card) => card !== null && card !== undefined);
  const isManualDeckVisible = !isDonePicking && availableCards.length > 0;

  if (isFetchingDeck) {
    return (
      <div
        className={`${
          embedded ? "h-full min-h-[50dvh]" : "min-h-[65dvh]"
        } flex flex-col items-center justify-center gap-3 font-sans text-[#EDE7DC]`}
      >
        <Loader2 className="w-6 h-6 animate-spin text-[#C5A059]" strokeWidth={1.7} />
        <span className="text-xs text-[#9E9689]">Loading deck…</span>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? "relative flex flex-col w-full min-h-[calc(100dvh-8.5rem)] overflow-hidden rounded-sm border border-[#C5A059]/20 bg-[#0E0D12]/90 backdrop-blur-sm font-sans text-[#EDE7DC]"
          : "relative w-full flex flex-col flex-1 font-sans"
      }
    >
      <SpreadMoodAtmosphere drawnCards={drawnCards} embedded={embedded} />

      {/* Top Workspace Control Bar */}
      <div
        className={`relative w-full max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 z-30 ${
          embedded ? "px-4 pt-4" : "px-0 sm:px-2 pt-1 pb-4"
        }`}
      >
        <SettingsPanel />
        <div className="flex items-center gap-3 sm:gap-4 ml-auto">
          <LunarPhaseDial pulseStep={drawnCount} />
          {hasDrawnCards && (
            <p className="font-mono text-xs text-[#9E9689] tabular-nums">
              {drawnCount} / {drawnCards.length} drawn
            </p>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="relative w-full max-w-lg mx-auto px-4 mb-4 z-30"
        >
          <div className="rounded-lg border border-[#8B3A32] bg-[#5E1914]/35 px-4 py-2.5 text-[#F2DCD8] text-xs sm:text-sm text-center">
            {error}
          </div>
        </div>
      )}

      {isShuffling && (
        <div
          className={`${
            embedded ? "absolute" : "fixed"
          } inset-0 z-50 flex items-center justify-center bg-black/80 transition-opacity duration-300`}
        >
          <Motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: RITUAL_EASE }}
            className="folio-plate folio-inset relative flex flex-col items-center gap-5 rounded-sm px-10 py-8 shadow-2xl"
          >
            <div className="relative flex h-14 w-14 items-center justify-center">
              <Motion.svg
                aria-hidden="true"
                viewBox="0 0 64 64"
                className="h-full w-full"
                fill="none"
                initial={{ rotate: 0 }}
                animate={{ rotate: 180 }}
                transition={{ duration: 1.4, ease: RITUAL_EASE }}
              >
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  stroke="#C5A059"
                  strokeOpacity="0.6"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <polygon
                  points="32,10 54,32 32,54 10,32"
                  stroke="#8A6D3B"
                  strokeOpacity="0.7"
                  strokeWidth="0.9"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="14"
                  stroke="#C5A059"
                  strokeOpacity="0.85"
                  strokeWidth="1"
                />
                <circle cx="32" cy="32" r="3" fill="#C5A059" />
              </Motion.svg>
            </div>

            <p className="text-sm font-medium text-[#F5F0E6]">
              Shuffling the Deck…
            </p>
          </Motion.div>
        </div>
      )}

      <div
        className={`relative z-10 flex-1 flex flex-col items-center ${
          embedded ? "px-3 sm:px-6 pt-4" : "px-0 sm:px-4 pt-4 md:pt-8"
        } ${
          isManualDeckVisible
            ? "justify-start pb-48 sm:pb-64"
            : isDonePicking
              ? "justify-center pb-24 sm:pb-28"
              : "justify-center pb-12"
        }`}
      >
        {!hasDrawnCards ? (
          <Motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: RITUAL_EASE }}
            className="relative flex flex-col items-center text-center px-6 sm:px-10 py-8 max-w-md z-10"
          >
            <RegistrationMarks size="md" />
            <div className="mb-5 flex h-12 w-8 items-center justify-center rounded-[2px] border border-[#C5A059]/40 bg-[#141218]">
              <span className="font-display text-xs text-[#C5A059]">0</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl tracking-[0.08em] uppercase text-[#F5F0E6] mb-3 text-balance">
              Draw Your Spread
            </h1>
            <p className="text-sm text-[#9E9689] leading-relaxed max-w-[44ch] mb-6">
              Draw immediately with your current spread settings, or open Spread
              in the top-left to configure card count, draw mode, and reversals.
            </p>
            <button
              type="button"
              onClick={startDrawSequence}
              disabled={isShuffling}
              className="rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] px-6 py-2.5 text-xs font-semibold tracking-wide text-[#0B0A0E] transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
            >
              Draw Cards
            </button>
          </Motion.div>
        ) : (
          <div className="relative flex flex-col items-center w-full max-w-7xl z-10 gap-6">
            {drawnCards.length >= 2 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 800 32"
                preserveAspectRatio="none"
                className="hidden md:block pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[72%] max-w-4xl h-8 z-0"
                fill="none"
              >
                <line
                  x1="20"
                  y1="16"
                  x2="780"
                  y2="16"
                  stroke="#C5A059"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle
                  cx="400"
                  cy="16"
                  r="3"
                  fill="#141218"
                  stroke="#C5A059"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
              </svg>
            )}
            <div className="relative z-10 flex flex-wrap justify-center gap-4 sm:gap-7 lg:gap-10 w-full">
              {drawnCards.map((card, index) => (
                <CardSlot key={card?.card_id ?? index} index={index} />
              ))}
            </div>
          </div>
        )}
      </div>

      {isDonePicking && <PileReadingModal drawnCards={drawnCards} />}

      <AnimatePresence>
        {!isDonePicking && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: RITUAL_EASE }}
          >
            <SemicircleDeck embedded={embedded} />
          </Motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
